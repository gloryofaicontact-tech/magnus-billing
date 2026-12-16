<?php

class SipProvisioningController extends CController
{
    public function actionRedeem()
    {
        header('Cache-Control: no-store');
        header('Content-Type: application/json; charset=UTF-8');
        $request = Yii::app()->request;
        if (!$request->getIsSecureConnection()) {
            http_response_code(403);
            echo CJSON::encode(['error' => 'HTTPS required.']);
            return;
        }
        if (!$request->getIsPostRequest()) {
            header('Allow: POST');
            http_response_code(405);
            echo CJSON::encode(['error' => 'POST required.']);
            return;
        }
        $token = $request->getPost('token', '');
        $account = is_string($token) && preg_match('/\A[0-9a-f]{64}\z/', $token)
            ? SipProvisioning::redeem($token) : null;
        if (!$account) {
            http_response_code(404);
            echo CJSON::encode(['error' => 'Setup code is invalid, expired, or already used.']);
            return;
        }
        echo CJSON::encode($account);
    }
}
