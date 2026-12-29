(function () {
    'use strict';
    async function request(action, params) {
        const body = new URLSearchParams({pricing:JSON.stringify({...params, action})});
        if (window.CSRF_TOKEN_NAME && window.CSRF_TOKEN) {
            body.set(window.CSRF_TOKEN_NAME, window.CSRF_TOKEN);
        }
        const response = await fetch('index.php/rate/pricing', {
            method: 'POST',
            headers: {'X-Requested-With':'XMLHttpRequest'},
            body
        });
        if (!response.ok) throw Error('Pricing request failed (' + response.status + ')');
        const result = await response.json();
        if (result.error) throw Error(result.error);
        return result;
    }

    function openPricing(showDaily = false) {
        const modal = document.createElement('dialog');
        modal.className = 'mb-pricing';
        modal.innerHTML = `
        <style>
        .mb-pricing {width:min(980px,94vw);max-height:90vh;color:#172a40;border:0;border-radius:12px;padding:24px;font:14px/1.5 Arial;background:white}
        .mb-pricing::backdrop {background:#07182bbb}
        .mb-pricing button {border:0;border-radius:5px;background:#155c92;color:white;padding:8px 14px;cursor:pointer;margin:4px}
        .mb-pricing button:disabled {opacity:.45}
        .mb-pricing section {display:grid;grid-template-columns:repeat(auto-fit,minmax(195px,1fr));gap:12px;margin:14px 0}
        .mb-pricing input,.mb-pricing select {width:100%;display:block;padding:8px;color:#162d42;background:white;border:1px solid #abbccd;border-radius:4px}
        .mb-pricing table {width:100%;text-align:left;font:inherit}
        .mb-pricing td,.mb-pricing th {border-bottom:1px solid #dde5ec;padding:6px}
        .mb-pricing aside {color:#a12616}
        .mb-pricing output {display:block;background:#eef5fa;padding:12px;white-space:pre-wrap}
        </style>
        <button style="float:right" type="button">Close</button>
        <h2>Tariff rules</h2>
        <nav><button>Rules</button><button>New rule</button><button>Simulate call</button><button>Daily customer summary</button></nav>
        <aside role="alert"></aside><main></main>`;
        document.body.append(modal);
        modal.onclose = () => modal.remove();
        modal.querySelector('button').onclick = () => modal.close();
        const main = modal.querySelector('main'), error = modal.querySelector('aside');
        const [list, create, simulate, daily] = modal.querySelectorAll('nav button');
        let data, offset = 0;
        async function run(fn) {
            error.textContent = '';
            modal.querySelector('nav').inert = main.inert = true;
            try { await fn(); }
            catch (e) { error.textContent = e.message; }
            finally { modal.querySelector('nav').inert = main.inert = false; }
        }
        function load(start) {
            return run(async () => {
                data = await request('list', {offset:start});
                modal.querySelector('h2').textContent = 'Tariff rules';
                offset = start;
                create.disabled = false;
                main.innerHTML = `<p>Longest prefix first, then originating, presented, any caller and base tariff. Higher priority wins within a match type.</p>
                <table><thead><tr><th>Plan</th><th>Prefix</th><th>Caller ID</th><th>Per min</th><th>Priority</th><th>Start UTC</th><th>Status</th><th></th></tr></thead><tbody></tbody></table>
                <p></p><button>Previous</button><button>Next</button>`;
                for (const row of data.rows.slice(0,50)) {
                    const tr = main.querySelector('tbody').insertRow();
                    for (const value of [row.plan_name,row.prefix,row.caller_id_type+' '+row.caller_id,row.rateinitial,row.priority,row.effective_from,+row.status?'Enabled':'Disabled']) {
                        tr.insertCell().textContent = value;
                    }
                    const edit = document.createElement('button');
                    edit.textContent = 'Edit';
                    edit.onclick = () => editor(row);
                    tr.insertCell().append(edit);
                }
                if (!data.rows.length) main.querySelector('table+p').textContent = 'No rules on this page.';
                const [prev,next] = main.querySelectorAll('button');
                prev.disabled = !offset;
                next.disabled = data.rows.length <= 50;
                prev.onclick = () => load(offset-50);
                next.onclick = () => load(offset+50);
            });
        }
        function editor(row, preview = false) {
            modal.querySelector('h2').textContent = preview ? 'Simulate call' : 'Tariff rules';
            error.textContent = '';
            main.innerHTML = '<p></p><form><section></section><button></button></form><output></output>';
            main.querySelector('p').textContent = preview
                ? 'Direct customer estimate using enabled rates. Enter destination digits after dial rewriting. No calls or charges.'
                : 'Use an existing prefix. Originating matches verified callers or SIP accounts. Presented matches the outbound Caller ID. Expiry is exclusive.';
            const form = main.querySelector('form');
            function field(key, title, kind='text', initial='', optional=false) {
                const label = document.createElement('label');
                label.textContent = title;
                const el = document.createElement(Array.isArray(kind)?'select':'input');
                el.name = key;
                if (Array.isArray(kind)) {
                    el.add(new Option('Choose…',''));
                    for (const item of kind) el.add(new Option(item.name,item.id));
                } else el.type = kind;
                el.required = !optional;
                let value = row[key] ?? initial;
                if (kind === 'datetime-local') {
                    el.step = 1;
                    value = value.replace(' ','T');
                }
                el.value = value;
                label.append(el);
                form.querySelector('section').append(label);
                return el;
            }
            const now = new Date().toISOString().slice(0,19);
            if (preview) {
                field('user','Customer username');
                field('number','Destination digits');
                field('seconds','Answered seconds','number',60).min = 1;
                field('sip','SIP account (optional)','text','',true);
                field('origin','Originating ID (optional)','text','',true);
                field('presented','Presented ID (optional)','text','',true);
                field('utc','Call time UTC','datetime-local',now);
            } else {
                field('id_plan','Plan',data.plans);
                field('prefix','Destination prefix');
                field('id_trunk_group','Trunk group',data.groups);
                const type = field('caller_id_type','Caller match',['originating','presented','any'].map(id=>({id,name:id})));
                const caller = field('caller_id','Caller ID digits');
                type.onchange = () => { caller.disabled = type.value === 'any'; };
                type.onchange();
                field('effective_from','Start UTC','datetime-local',now);
                field('expires_at','Expiry UTC (optional)','datetime-local','',true);
                field('priority','Priority','number',0);
                field('rateinitial','Price per minute');
                field('initblock','Initial seconds','number',1);
                field('billingblock','Increment seconds','number',1);
                field('connectcharge','Connection charge','text',0);
                field('disconnectcharge','Disconnection charge','text',0);
                field('status','Status',[{id:0,name:'Disabled'},{id:1,name:'Enabled'}],0);
            }
            form.querySelector('button').textContent = preview?'Estimate charge':'Save rule';
            form.onsubmit = event => {
                event.preventDefault();
                const params = {id:row.id,updated_at:row.updated_at};
                for (const [key,value] of new FormData(form)) {
                    if (value) params[key] = form.elements[key].type === 'datetime-local'
                        ? value.replace('T',' ')+(value.length===16?':00':'') : value.trim();
                }
                const out = main.querySelector('output');
                out.textContent = '';
                run(async () => {
                    const result = await request(preview?'preview':'save',params);
                    if (!preview) return load(row.id?offset:0);
                    out.textContent = Object.entries(result).filter(([,v])=>v!=null)
                        .map(([key,v])=>key.replace(/_/g,' ')+'   '+v).join('\n');
                });
            };
        }
        daily.onclick = () => {
            modal.querySelector('h2').textContent = 'Daily customer summary';
            main.innerHTML = `<p>America/Santiago · Current BP call records only. Times shown as minutes:seconds.
                Each answered or failed record counts as one attempt.</p>
                <form><label>Call date <input type="date" required></label><button>Show calls</button></form>
                <div style="overflow:auto"><table><thead><tr><th>Customer</th><th>Attempts</th>
                <th>Answered</th><th>ASR</th><th>Talk</th><th>Billed</th><th>Average talk</th>
                <th>Longest</th><th>Revenue</th><th>Cost</th><th>Margin</th></tr></thead>
                <tbody></tbody></table></div><p role="status"></p>`;
            const input = main.querySelector('input');
            input.value = new Intl.DateTimeFormat('sv-SE', {timeZone:'America/Santiago'}).format(new Date());
            const duration = seconds => Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
            function refresh() {
                run(async () => {
                    const body = main.querySelector('tbody');
                    body.replaceChildren();
                    main.querySelector('[role=status]').textContent = '';
                    const {rows} = await request('daily',{day:input.value});
                    if (!rows.length) {
                        main.querySelector('[role=status]').textContent = 'No BP call records for this date.';
                        return;
                    }
                    const total = {username:'Total'};
                    for (const key of ['attempts','answered','talk','billed','longest','sale','cost','margin']) {
                        total[key] = rows.reduce((sum,r)=>key==='longest'?Math.max(sum,+r[key]):sum+Number(r[key]),0);
                    }
                    for (const r of [...rows,total]) {
                        const tr = body.insertRow();
                        if (r===total) tr.style.fontWeight = 'bold';
                        const average = +r.answered ? duration(Math.round(r.talk/r.answered)) : '—';
                        for (const value of [r.username || '#'+r.id_user,r.attempts,r.answered,
                            (100*r.answered/r.attempts).toFixed(2)+'%',duration(r.talk),duration(r.billed),
                            average,duration(r.longest),...[r.sale,r.cost,r.margin].map(v=>Number(v).toFixed(4))]) {
                            tr.insertCell().textContent = value;
                        }
                    }
                });
            }
            main.querySelector('form').onsubmit = e => { e.preventDefault(); refresh(); };
            refresh();
        };
        list.onclick = () => load(0);
        create.disabled = true;
        create.onclick = () => editor({});
        simulate.onclick = () => editor({},true);
        modal.showModal();
        if (showDaily === true) daily.onclick();
        else load(0);
    }

    function install() {
        if (!window.Ext || !Ext.onReady || !Ext.ClassManager) return setTimeout(install,200);
        Ext.onReady(function () {
            function attach(name, text, handler) {
              Ext.ClassManager.onCreated(function () {
                const grid = Ext.ClassManager.get(name);
                const init = grid.prototype.initComponent;
                Ext.override(grid, {
                    initComponent: function () {
                        init.apply(this, arguments);
                        if (App.user.isAdmin && Number(App.user.id) === 1) {
                            this.addDocked({xtype:'toolbar',dock:'top',items:[
                                {text,handler}
                            ]});
                        }
                    }
                });
              }, null, name);
            }
            attach('MBilling.view.rate.List','Tariff rules & simulator',()=>openPricing());
            attach('MBilling.view.callSummaryPerUser.List','Daily customer summary',()=>openPricing(true));
        });
    }
    install();
})();
