<?php
final class VoiceMarkup
{
    public static function apply(array &$rate)
    {
        if (isset($rate['base_rate'])) {
            return;
        }
        $rate['base_rate'] = $rate['rateinitial'];
        $rate['applied_markup'] = ($rate['price_source'] ?? 'plan') === 'user' ? 0 : $rate['markup_percent'];
        $units = (int) round($rate['applied_markup'] * 10000);
        if ($units > 0) {
            // Split whole and fractional currency units to avoid overflowing
            // the intermediate product. Round half up to BP's six decimals.
            $micro = (int) round(abs($rate['base_rate']) * 1000000);
            $extra = intdiv($micro, 1000000) * $units
                + intdiv(($micro % 1000000) * $units + 500000, 1000000);
            $rate['rateinitial'] = ($micro + $extra) / 1000000;
        }
    }
}
