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
        ];
    }

    public function relations()
    {
        return [
            'callerids' => [self::HAS_MANY, 'Callerid', 'id_callerid_group'],
        ];
    }
}
