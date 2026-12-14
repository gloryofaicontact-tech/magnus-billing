#!/bin/sh
set -eu

cd /var/www/html
test -x resources/asterisk/mbilling.php
test -s cron.php
exec tar -czf - cron.php record.php protected yii fpdf lib resources
