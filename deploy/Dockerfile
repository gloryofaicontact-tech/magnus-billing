FROM php:8.2-apache

RUN apt-get update \
    && apt-get install -y --no-install-recommends libfreetype6-dev libjpeg-dev libpng-dev libzip-dev \
    && docker-php-ext-configure gd --with-freetype --with-jpeg \
    && docker-php-ext-install -j"$(nproc)" gd mysqli pdo_mysql sockets zip \
    && rm -rf /var/lib/apt/lists/*

COPY deploy/apache.conf /etc/apache2/conf-available/voxinnova.conf
COPY .docker-dev/php.ini /usr/local/etc/php/conf.d/voxinnova.ini
COPY deploy/entrypoint.sh deploy/migrate.php deploy/simulate-rate.php deploy/export-host-billing.sh /opt/voxinnova/
COPY deploy/migrations/ /opt/voxinnova/migrations/
COPY rate-rules.js index.php cron.php record.php icons.js robots.txt /var/www/html/
COPY protected/ /var/www/html/protected/
COPY yii/ /var/www/html/yii/
COPY fpdf/ /var/www/html/fpdf/
COPY lib/ /var/www/html/lib/
COPY resources/ /var/www/html/resources/
COPY build/production/MBilling/ /var/www/html/

RUN a2enconf voxinnova \
    && a2enmod remoteip \
    && mkdir -p /etc/asterisk /var/www/html/protected/runtime /var/www/html/assets \
    && chown www-data:www-data /var/www/html/protected/runtime /var/www/html/assets \
    && chmod 755 /var/www/html/resources/asterisk/mbilling.php \
    && printf '\ndisplay_errors = Off\nlog_errors = On\n' >> /usr/local/etc/php/conf.d/voxinnova.ini \
    && sed -i "s/define('YII_DEBUG', true)/define('YII_DEBUG', false)/" /var/www/html/index.php \
    && sed -i "s/Ext.repoDevMode = true;/Ext.repoDevMode = false;/; s/var theme = window.isTablet .* : window.theme;/var theme = 'blue-triton';/" /var/www/html/index.html \
    && grep -qF "var theme = 'blue-triton';" /var/www/html/index.html \
    && grep -qF 'rate-rules.js' /var/www/html/index.html \
    && test -s /var/www/html/rate-rules.js \
    && test -s /var/www/html/blue-triton/app.js \
    && test -s /var/www/html/blue-triton/resources/MBilling-all.css \
    && test -s /var/www/html/resources/images/login-page.png \
    && apache2ctl configtest

ENTRYPOINT ["/bin/sh", "/opt/voxinnova/entrypoint.sh"]
CMD ["apache2-foreground"]
