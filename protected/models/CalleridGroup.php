<?php

class CalleridGroup extends Model
{
    protected $_module = 'calleridGroup';

    public static function model($className = __CLASS__)
    {
        return parent::model($className);
    }

    public function tableName()
    {
        return 'pkg_callerid_group';
    }

    public function primaryKey()
    {
        return 'id';
    }

    public function rules()
    {
        return [
            ['name', 'required'],
            ['status', 'numerical', 'integerOnly' => true],
            ['name', 'length', 'max' => 100],
            ['description', 'length', 'max' => 255],
            ['outbound_numbers', 'validateOutboundNumbers'],
        ];
    }

    public function validateOutboundNumbers($attribute, $params)
    {
        $numbers = preg_split('/\R/', trim((string) $this->$attribute), -1, PREG_SPLIT_NO_EMPTY);
        $numbers = array_filter(array_map('trim', $numbers), 'strlen');
        foreach ($numbers as $number) {
            if (!preg_match('/\A\+?[0-9]{1,15}\z/', $number)) {
                $this->addError($attribute, 'Enter one outbound number per line, using digits and an optional leading +.');
                return;
            }
        }
        $this->$attribute = implode("\n", array_unique($numbers));
    }
}
