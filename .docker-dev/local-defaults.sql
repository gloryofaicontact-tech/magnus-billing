UPDATE pkg_configuration
SET config_value = 'blue-triton'
WHERE config_group_title = 'global'
  AND config_key = 'template'
  AND config_value = 'black-neptune';
