<?php
/**
 * Junta supabase/src/*.js en la Edge Function supabase/functions/don-chuy/index.ts.
 * Uso:  php tools/build-function.php
 * Luego se publica en Supabase → Edge Functions → don-chuy (pegar el archivo).
 */
$root = dirname(__DIR__);
$out = '';
foreach (['header', 'auth', 'push', 'main'] as $part) {
    $out .= rtrim((string) file_get_contents("$root/supabase/src/$part.js")) . "\n\n";
}
@mkdir("$root/supabase/functions/don-chuy", 0777, true);
file_put_contents("$root/supabase/functions/don-chuy/index.ts", $out);
echo 'Listo: supabase/functions/don-chuy/index.ts (' . strlen($out) . " bytes)\n";
