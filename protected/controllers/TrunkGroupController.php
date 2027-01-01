<?php

/**
 * Acoes do modulo "Call".
 *
 * =======================================
 * ###################################
 * MagnusBilling
 *
 * @package MagnusBilling
 * @author Adilson Leffa Magnus.
 * @copyright Copyright (C) 2005 - 2023 MagnusSolution. All rights reserved.
 * ###################################
 *
 * This software is released under the terms of the GNU Lesser General Public License v2.1
 * A copy of which is available from http://www.gnu.org/copyleft/lesser.html
 *
 * Please submit bug reports, patches, etc to https://github.com/magnusbilling/mbilling/issues
 * =======================================
 * Magnusbilling.com <info@magnusbilling.com>
 * 17/08/2012
 */

class TrunkGroupController extends Controller
{
    public $attributeOrder     = 't.name ASC';
    public $nameModelRelated   = 'TrunkGroupTrunk';
    public $nameFkRelated      = 'id_trunk_group';
    public $nameOtherFkRelated = 'id_trunk';

    public function init()
    {
        $this->instanceModel        = new TrunkGroup;
        $this->abstractModel        = TrunkGroup::model();
        $this->abstractModelRelated = TrunkGroupTrunk::model();
        $this->titleReport          = Yii::t('zii', 'Trunk Groups');

        parent::init();
    }

    public $relatedRecordOrder = 't.id ASC';
    private $shares;
    private $routeTransaction;

    private function rejectRoute($reason)
    {
        echo json_encode(['success' => false, 'rows' => [], 'errors' => $reason, 'msg' => $reason]);
        exit;
    }

    public function afterSave($model, $values)
    {
        if (!$this->success) {
            if ($this->routeTransaction) {
                $this->routeTransaction->rollback();
            }
            return;
        }
        $members = TrunkGroupTrunk::model()->findAll([
            'condition' => 'id_trunk_group = :key', 'params' => [':key' => $model->id], 'order' => 't.id ASC',
        ]);
        $weights = explode(',', (string)$model->weight);
        if ($this->shares !== null && (count($members) !== count($this->shares)
            || (int)$model->type !== 5 || $model->weight !== implode(',', $this->shares))) {
            $this->routeTransaction->rollback();
            $this->rejectRoute('Could not save the complete percentage route.');
        }
        foreach ($members as $i => $member) {
            $member->weight = $this->shares === null ? max(1, (int)($weights[$i] ?? 1))
                : ($this->shares[$member->id_trunk] ?? null);
            if ($member->weight === null || !$member->save()) {
                $this->success = false;
                if ($this->routeTransaction) {
                    $this->routeTransaction->rollback();
                }
                $this->rejectRoute('Could not save trunk weights.');
            }
        }
        if ($this->routeTransaction) {
            $this->routeTransaction->commit();
        }
    }

    public function saveUpdateAll($ids, $values, $module, $namePk, $subRecords)
    {
        if (Yii::app()->session['isClient']) {
            # retorna o resultado da execucao
            echo json_encode([
                $this->nameSuccess => false,
                $this->nameMsg     => 'Only admins can batch update this menu',
            ]);
            exit;
        }

        $values = $this->getAttributesRequest();

        $groups = new CDbCriteria();
        $groups->addInCondition('id', $ids);
        $groups->addCondition('type=5');
        if ((int)($values['type'] ?? 0) === 5 || TrunkGroup::model()->exists($groups)) {
            $this->rejectRoute('Edit percentage groups individually.');
        }
        $criteria = new CDbCriteria();
        $criteria->addInCondition($this->nameFkRelated, $ids);
        $this->success = $this->abstractModelRelated->deleteAll($criteria);

        foreach ($ids as $key => $id_trunk_group) {
            foreach ($values['id_trunk'] as $key => $value) {

                $model                 = new TrunkGroupTrunk;
                $model->id_trunk_group = $id_trunk_group;
                $model->id_trunk       = $value;

                $id_trunk_group . ' ' . $value;
                $this->success = $model->save();
            }
        }

        echo json_encode([
            $this->nameSuccess => $this->success,
            $this->nameMsg     => 'Success',
        ]);
        exit;
    }

    public function beforeSave($values)
    {

        require_once __DIR__ . '/../../resources/asterisk/PercentageRoute.php';
        $previous = empty($values['id']) ? null : TrunkGroup::model()->findByPk((int)$values['id']);
        $type = $values['type'] ?? ($previous->type ?? 1);
        if (!in_array((string)$type, ['1','2','3','4','5'], true)) {
            $this->rejectRoute('Invalid routing type.');
        }
        $this->shares = null;
        if ((int)$type === PercentageRoute::TYPE) {
            $this->shares = PercentageRoute::shares($values['id_trunk'] ?? [], $values['weight'] ?? null);
            if (!$this->shares) {
                $this->rejectRoute('Select unique trunks and enter one whole percentage (0 to 100) per trunk totaling 100%.');
            }
        }
        if ((int)$type === 5 || (int)($previous->type ?? 0) === 5) {
            $this->routeTransaction = Yii::app()->db->beginTransaction();
        }
        if (count($values['id_trunk'] ?? []) > 17) {
            echo json_encode([
                'success' => false,
                'rows'    => [],
                'errors'  => 'Maximum trunks is 17',
            ]);
            exit;
        }

        return $values;
    }
}
