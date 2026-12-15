<?php

class CalleridGroupController extends Controller
{
    public $attributeOrder = 't.id';

    public function init()
    {
        $this->instanceModel = new CalleridGroup;
        $this->abstractModel = CalleridGroup::model();
        $this->titleReport   = Yii::t('zii', 'Caller ID Groups');
        parent::init();
    }
}
