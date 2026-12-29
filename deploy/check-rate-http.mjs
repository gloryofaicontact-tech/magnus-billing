// Local, disposable BP seed only. Requires Node 20+ and a demo customer with
// a plan, a trunk group and prefix 07. Creates one disabled test rule.
import assert from 'node:assert/strict';
import { createHash, randomInt } from 'node:crypto';

const base = 'http://127.0.0.1:8080/index.php';
const { RATE_TEST_DISPOSABLE, RATE_TEST_PASSWORD } = process.env;
assert(RATE_TEST_DISPOSABLE === 'yes' && RATE_TEST_PASSWORD);
const cookies = new Map();
async function send(path, data) {
    const response = await fetch(base + path, {
        method: data ? 'POST' : 'GET',
        redirect: 'error',
        headers: { Cookie: [...cookies.values()].join('; '), 'X-Requested-With': 'XMLHttpRequest' },
        body: data && new URLSearchParams(data)
    });
    for (const cookie of response.headers.getSetCookie()) {
        cookies.set(cookie.split('=')[0], cookie.split(';')[0]);
    }
    return response;
}
const init = await (await send('')).text();
const token = { [JSON.parse(init.match(/window.CSRF_TOKEN_NAME = (.*?);/)[1])]:
    JSON.parse(init.match(/window.CSRF_TOKEN = (.*?);/)[1]) };
const password = createHash('sha1').update(RATE_TEST_PASSWORD).digest('hex').toUpperCase();
const login = await send('/authentication/login', {...token, user:'root', password});
assert((await login.json()).success);
const path = '/rate/pricing';
assert.equal((await send(path, {pricing:'{}'})).status, 400);
async function pricing(params) {
    const result = await (await send(path, {...token, pricing:JSON.stringify(params)})).json();
    assert(!result.error, result.error);
    return result;
}
const list = () => pricing({action:'list'});
assert(Array.isArray((await pricing({action:'daily',day:'2026-12-28'})).rows));
const {plans, groups} = await list();
const origin = '00' + randomInt(100000, 999999);
const rule = {action:'save', id_plan:plans.find(p=>p.name==='Local demo').id,
    id_trunk_group:groups.find(g=>g.name==='Demo group').id, prefix:'07',
    caller_id_type:'originating', caller_id:origin, status:0, rateinitial:'2.5',
    initblock:30, billingblock:30, connectcharge:0, disconnectcharge:0,
    effective_from:'2026-01-01 00:00:00', priority:1};
const preview = (overrides = {}) => pricing({action:'preview', user:'demo', number:'071234',
    seconds:31, origin, utc:'2027-01-01 00:00:00', ...overrides});
const current = async () => (await list()).rows.find(r=>r.caller_id===origin);
assert((await pricing(rule)).saved);
assert.equal((await preview()).result,'no_matching_rate');
try {
    const expiry = '2027-02-01 00:00:00';
    assert((await pricing({...await current(), action:'save', status:1, expires_at:expiry})).saved);
    const estimate = await preview();
    assert.equal(estimate.source,'originating');
    assert.equal(Number(estimate.estimated_charge),2.5);
    assert.equal((await preview({utc:expiry})).result,'no_matching_rate');
    assert.equal((await preview({utc:rule.effective_from})).source,'originating');
    assert.equal((await preview({origin:origin.slice(2)})).result,'no_matching_rate');
} finally {
    const row = await current();
    if (+row.status) await pricing({...row, action:'save', status:0, expires_at:''});
}
assert.equal((await preview()).result,'no_matching_rate');
console.log('BP pricing HTTP checks passed');
