<?php

class SipProvisioning
{
    public static function settings()
    {
        return [
            'server' => getenv('VOXINNOVA_SIP_SERVER') ?: 'bp.voxinnova.com',
            'port' => (int) (getenv('VOXINNOVA_SIP_PORT') ?: 5060),
            'transport' => getenv('VOXINNOVA_SIP_TRANSPORT') ?: 'udp',
        ];
    }

    public static function issue($sipId)
    {
        require_once Yii::getPathOfAlias('application') . '/../lib/GoogleAuthenticator/vendor/autoload.php';
        $token = bin2hex(random_bytes(32));
        $url = Yii::app()->createAbsoluteUrl('sipProvisioning/redeem', [], 'https');
        $options = new \chillerlan\QRCode\QROptions([
            'outputType' => \chillerlan\QRCode\QRCode::OUTPUT_MARKUP_SVG,
            'imageBase64' => true,
        ]);
        $qr = (new \chillerlan\QRCode\QRCode($options))->render($url . '#token=' . $token);
        $db = Yii::app()->db;
        $db->createCommand('DELETE FROM pkg_sip_provisioning WHERE expires_at <= UTC_TIMESTAMP()')->execute();
        $db->createCommand('INSERT INTO pkg_sip_provisioning (token_hash, id_sip, expires_at)
            VALUES (:hash, :sip, UTC_TIMESTAMP() + INTERVAL 5 MINUTE)')->execute([
                ':hash' => hash('sha256', $token), ':sip' => $sipId,
            ]);
        return $qr;
    }

    public static function redeem($token)
    {
        $db = Yii::app()->db;
        $params = [':hash' => hash('sha256', $token)];
        $sip = $db->createCommand('SELECT s.name, s.defaultuser, s.secret
            FROM pkg_sip_provisioning q JOIN pkg_sip s ON s.id = q.id_sip
            JOIN pkg_user u ON u.id = s.id_user
            WHERE q.token_hash = :hash AND q.expires_at > UTC_TIMESTAMP()
              AND s.status = 1 AND u.active = 1 AND s.host = \'dynamic\' AND s.secret <> \'\'')->queryRow(true, $params);
        if (!$sip || !$db->createCommand('DELETE FROM pkg_sip_provisioning
            WHERE token_hash = :hash AND expires_at > UTC_TIMESTAMP()')->execute($params)) {
            return null;
        }

        return self::settings() + [
            'extension' => $sip['name'],
            'username' => $sip['defaultuser'] ?: $sip['name'],
            'password' => $sip['secret'],
        ];
    }
}
