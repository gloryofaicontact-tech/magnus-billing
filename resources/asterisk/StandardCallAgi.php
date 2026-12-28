<?php

class StandardCallAgi
{

    public function processCall(&$MAGNUS, &$agi, &$CalcAgi)
    {
        //Play intro message
        if (strlen($MAGNUS->agiconfig['intro_prompt']) > 0) {
            $agi->stream_file($MAGNUS->agiconfig['intro_prompt'], '#');
        }

        // CALL AUTHENTICATE AND WE HAVE ENOUGH CREDIT TO GO AHEAD
        $started = gmdate('Y-m-d H:i:s');
        $MAGNUS->authorizedOrigin = null;
        if (AuthenticateAgi::authenticateUser($agi, $MAGNUS) == 1) {
            $outboundCallerId = $this->getOutboundCallerId($MAGNUS->modelSip, $agi);
            // Never use an arbitrary SIP From header as a pricing credential.
            $origin = $MAGNUS->authorizedOrigin;
            if ($origin === null && isset($MAGNUS->modelSip->name)
                && (string) $MAGNUS->modelSip->name === (string) $MAGNUS->sip_account
                && (int) $MAGNUS->modelSip->id_user === (int) $MAGNUS->id_user) {
                $origin = $MAGNUS->modelSip->name;
            }
            $MAGNUS->tariffContext = new TariffContext($origin, $outboundCallerId, $started);
            for ($i = 0; $i < $MAGNUS->agiconfig['number_try']; $i++) {
                // CREATE A DIFFERENT UNIQUEID FOR EACH TRY
                if ($i > 0) {
                    $MAGNUS->uniqueid = $MAGNUS->uniqueid + 1000000000;
                }
                $MAGNUS->extension = $MAGNUS->dnid;

                if ($MAGNUS->active == 4) {
                    $agi->verbose("User cant make call. User status is " . $MAGNUS->active, 5);
                    $MAGNUS->hangup($agi, 21);
                    exit;
                }

                if ($MAGNUS->agiconfig['use_dnid'] == 1 && strlen($MAGNUS->dnid) > 2 && $i == 0) {
                    $MAGNUS->destination = $MAGNUS->dnid;
                }

                if ($MAGNUS->checkNumber($agi, $CalcAgi, $i, true) == 1) {
                    // PERFORM THE CALL
                    $result_callperf = $CalcAgi->sendCall($agi, $MAGNUS->destination, $MAGNUS, 0, $outboundCallerId);

                    // INSERT CDR  & UPDATE SYSTEM
                    $CalcAgi->updateSystem($MAGNUS, $agi);

                    if ($MAGNUS->agiconfig['say_balance_after_call'] == 1) {
                        $MAGNUS->sayBalance($agi, $MAGNUS->credit);
                    }
                } else {
                    $MAGNUS->hangup($agi, 1);
                    exit;
                }

                $MAGNUS->agiconfig['use_dnid'] = 0;
            } //END FOR
        }
        $MAGNUS->hangup($agi);
    }

    private function getOutboundCallerId($sip, $agi)
    {
        $groupId = (int) ($sip->id_callerid_group ?? 0);
        if ($groupId > 0) {
            $sql = "SELECT outbound_numbers FROM pkg_callerid_group WHERE id = $groupId AND status = 1";
            $numbers = preg_split('/\R/', (string) $agi->query($sql)->fetchColumn());
            $numbers = array_values(preg_grep('/\A\+?[0-9]{1,15}\z/', $numbers));
            if ($numbers) {
                return $numbers[array_rand($numbers)];
            }
            $agi->verbose('Caller ID group ' . $groupId . ' has no active outbound numbers.', 1);
        }

        return isset($sip->callerid) && trim((string) $sip->callerid) !== '' ? $sip->callerid : null;
    }
}
