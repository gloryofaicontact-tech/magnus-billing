FROM php:8.2-apache

RUN apt-get update \
    && apt-get install -y --no-install-recommends libfreetype6-dev libjpeg-dev libpng-dev \
    && docker-php-ext-configure gd --with-freetype --with-jpeg \
    && docker-php-ext-install -j"$(nproc)" gd mysqli pdo_mysql \
    && rm -rf /var/lib/apt/lists/* \
    && printf '<Directory /var/www/html>\n    DirectoryIndex disabled\n    DirectoryIndex index.html index.php\n</Directory>\n' > /etc/apache2/conf-available/zz-mbilling.conf \
    && a2enconf zz-mbilling \
    && mkdir -p /var/www/html/protected/runtime /var/www/html/assets \
    && chown www-data:www-data /var/www/html/protected/runtime /var/www/html/assets
