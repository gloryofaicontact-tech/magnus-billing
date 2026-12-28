<?php

/**
 * Url for paypal ruturn http://ip/billing/index.php/paypal .
 */
class PaypalController extends Controller
{

    public function actionIndex()
    {

        if (!Yii::app()->request->isPostRequest) {
            header('Allow: POST');
            http_response_code(405);
            return;
        }
        if (stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/x-www-form-urlencoded') !== 0
            || !isset($_POST['txn_id'], $_POST['payment_status'], $_POST['mc_gross'],
                $_POST['mc_currency'], $_POST['item_number'])) {
            http_response_code(400);
            echo 'Invalid IPN';
            return;
        }

        $ipn = new PaypalIPN();
        $ipn->usePHPCerts();
        $verified = $ipn->verifyIPN();
        if ($verified) {
            Yii::log('EPAYMENT PAYPAL: verification successful', 'info');

            $modelMethodpay = Methodpay::model()->find("payment_method = 'Paypal' AND id_user = 1 AND active = 1");
            if (!isset($modelMethodpay->id)) {
                exit;
            }

            if (! $this->isConfiguredPaypalReceiver($_POST, $modelMethodpay->username)) {
                Yii::log('EPAYMENT PAYPAL: receiver does not match configured merchant', 'error');
                header("HTTP/1.1 200 OK");
                return;
            }

            $currency = strtoupper($this->config['global']['base_currency']);
            if (in_array($currency, ['U$S', 'U$', '$'], true)) {
                $currency = 'USD';
            } elseif ($currency === 'R$') {
                $currency = 'BRL';
            } elseif ($currency === 'AUD$') {
                $currency = 'AUD';
            } elseif ($currency === '€') {
                $currency = 'EUR';
            }
            $gross = $_POST['mc_gross'];
            $fee = $modelMethodpay->fee == 1 ? ($_POST['mc_fee'] ?? null) : 0;
            if ($_POST['mc_currency'] !== $currency || !is_numeric($gross) || !is_numeric($fee)
                || $fee < 0 || $gross <= $fee || $gross < $modelMethodpay->min
                || ($modelMethodpay->max > 0 && $gross > $modelMethodpay->max)
                || empty($_POST['txn_id'])) {
                Yii::log('PayPal payment requires manual review: currency, amount or transaction ID.', 'error');
                return;
            }
            $amount = $gross - $fee;
            $txn_id = $_POST['txn_id'];
            $item_number = $_POST['item_number'];
            $description      = 'Paypal, Nro. de transaccion ' . $txn_id;
            // BuyCredit sends timestamp-username-id. Usernames may contain hyphens.
            if (!preg_match('/^[0-9]{14}-(.+)-([0-9]+)$/D', $item_number, $parts)) {
                return;
            }
            [, $username, $id_user] = $parts;

            Yii::log('EPAYMENT PAYPAL: OK CONTINE TO ADD CREDIT', 'info');

            if ($_POST['payment_status'] == 'Completed') {
                Yii::log('PAYMENT VERIFIED', 'info');
                $modelUser = User::model()->findByPk((int) $id_user);

                if (isset($modelUser->id) && $modelUser->username === $username && Refill::model()->countRefill($txn_id, $modelUser->id) == 0) {

                    //checa se o usaurio ja fez pagamentos
                    if ($this->config['global']['paypal_new_user'] == 0) {
                        $modelRefillCount = Refill::model()->count('id_user = :key', array(':key' => $modelUser->id));

                        if ($modelRefillCount == 0) {
                            $mail_subject = "RECURRING SERVICES : PAYPAL";
                            $mail_content = "SERVICE NAME = PAYPAL";
                            $mail_content .= "\n\nCARDID = " . $modelUser->id;
                            $mail_content .= "\nTotal transation = " . $amount;
                            $mail_content .= "\nERROR,  PAYMENT STARTD BUT NO COMPLETE, FISRT PAYMENT FOR USER " . $modelUser->username . ",   TRANSACTION ID " . $txn_id . "";

                            $mail = new Mail(null, $modelUser->id, null, $mail_content, $mail_subject);
                            $mail->send($this->config['global']['admin_email']);
                            header("HTTP/1.1 200 OK");
                            exit;
                        } else {
                            Yii::log($modelUser->id . ' ' . $amount . ' ' . $description . ' ' . $txn_id, 'error');
                            UserCreditManager::releaseUserCredit($modelUser->id, $amount, $description, 1, $txn_id);
                        }

                    } else {
                        Yii::log($modelUser->id . ' ' . $amount . ' ' . $description . ' ' . $txn_id, 'error');
                        UserCreditManager::releaseUserCredit($modelUser->id, $amount, $description, 1, $txn_id);
                    }
                } else {
                    Yii::log('USERNAE NOT FOUND', 'info');
                }
            }
        } else {
            Yii::log('EPAYMENT PAYPAL: VERIFICATION FAILED', 'info');
        }
        header("HTTP/1.1 200 OK");
    }

    protected function isConfiguredPaypalReceiver($ipn, $configuredReceiver)
    {
        $configuredReceiver = strtolower(trim((string) $configuredReceiver));
        if ($configuredReceiver === '' || ! is_array($ipn)) {
            return false;
        }

        foreach (['receiver_email', 'business'] as $receiverField) {
            if (! isset($ipn[$receiverField]) || trim((string) $ipn[$receiverField]) === '') {
                continue;
            }

            if (hash_equals($configuredReceiver, strtolower(trim((string) $ipn[$receiverField])))) {
                return true;
            }
        }

        return false;
    }
}

class PaypalIPN
{
    /** @var bool Indicates if the sandbox endpoint is used. */
    private $use_sandbox = false;
    /** @var bool Indicates if the local certificates are used. */
    private $use_local_certs = true;

    /** Production Postback URL */
    const VERIFY_URI = 'https://ipnpb.paypal.com/cgi-bin/webscr';
    /** Sandbox Postback URL */
    const SANDBOX_VERIFY_URI = 'https://ipnpb.sandbox.paypal.com/cgi-bin/webscr';

    /** Response from PayPal indicating validation was successful */
    const VALID = 'VERIFIED';
    /** Response from PayPal indicating validation failed */
    const INVALID = 'INVALID';

    /**
     * Sets the IPN verification to sandbox mode (for use when testing,
     * should not be enabled in production).
     * @return void
     */
    public function useSandbox()
    {
        $this->use_sandbox = true;
    }

    /**
     * Sets curl to use php curl's built in certs (may be required in some
     * environments).
     * @return void
     */
    public function usePHPCerts()
    {
        $this->use_local_certs = false;
    }

    /**
     * Determine endpoint to post the verification data to.
     *
     * @return string
     */
    public function getPaypalUri()
    {
        if ($this->use_sandbox) {
            return self::SANDBOX_VERIFY_URI;
        } else {
            return self::VERIFY_URI;
        }
    }

    /**
     * Verification Function
     * Sends the incoming post data back to PayPal using the cURL library.
     *
     * @return bool
     * @throws Exception
     */
    public function verifyIPN()
    {
        if (!count($_POST)) {
            Yii::log('EPAYMENT PAYPAL: Missing POST Data', 'error');
            throw new Exception("Missing POST Data");
        }

        $raw_post_data  = file_get_contents('php://input');
        $req = 'cmd=_notify-validate&' . $raw_post_data;

        // Post the data back to PayPal, using curl. Throw exceptions if errors occur.
        $ch = curl_init($this->getPaypalUri());
        curl_setopt($ch, CURLOPT_HTTP_VERSION, CURL_HTTP_VERSION_1_1);
        curl_setopt($ch, CURLOPT_POST, 1);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, 1);
        curl_setopt($ch, CURLOPT_POSTFIELDS, $req);
        curl_setopt($ch, CURLOPT_SSLVERSION, 6);
        curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, 1);
        curl_setopt($ch, CURLOPT_SSL_VERIFYHOST, 2);

        // This is often required if the server is missing a global cert bundle, or is using an outdated one.
        if ($this->use_local_certs) {
            curl_setopt($ch, CURLOPT_CAINFO, __DIR__ . "/cert/cacert.pem");
        }
        curl_setopt($ch, CURLOPT_FORBID_REUSE, 1);
        curl_setopt($ch, CURLOPT_CONNECTTIMEOUT, 30);
        curl_setopt($ch, CURLOPT_HTTPHEADER, array(
            'User-Agent: PHP-IPN-Verification-Script',
            'Connection: Close',
        ));
        $res = curl_exec($ch);

        Yii::log(print_r($res, true), 'error');
        if (!($res)) {
            $errno  = curl_errno($ch);
            $errstr = curl_error($ch);
            curl_close($ch);
            Yii::log("cURL error: [$errno] $errstr", 'error');
            throw new Exception("cURL error: [$errno] $errstr");
        }

        $info      = curl_getinfo($ch);
        $http_code = $info['http_code'];
        if ($http_code != 200) {
            Yii::log("PayPal responded with http code $http_code", 'error');
            throw new Exception("PayPal responded with http code $http_code");
        }

        curl_close($ch);

        // Check if PayPal verifies the IPN data, and if so, return true.
        if ($res == self::VALID) {
            return true;
        } else {
            return false;
        }
    }
}
