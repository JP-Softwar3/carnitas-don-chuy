<?php
/**
 * Arma index.html, admin.html y manifest.webmanifest desde tools/*.tpl.html.
 * Uso:  php tools/build.php        (después de cambiar algo en assets/ o en las plantillas)
 * La conexión a Supabase sale de tools/public-config.json ({ "url": ..., "key": llave pública anon }).
 */
declare(strict_types=1);
$root = dirname(__DIR__);
$cfg = json_decode((string) file_get_contents("$root/tools/public-config.json"), true);
$common = (string) file_get_contents("$root/assets/js/common.js");

$v = fn(string $p): string => $p . '?v=' . (is_file("$root/$p") ? filemtime("$root/$p") : time());
$icon = function (string $name, int $size = 21) use ($common): string {
    preg_match('/^\s{4}\'?' . preg_quote($name, '/') . '\'?:\s*\'(.*?)\',?$/m', $common, $m);
    return '<svg class="ico" width="' . $size . '" height="' . $size . '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' . ($m[1] ?? '') . '</svg>';
};
// Vigía: si en 12 s la página no abrió, dice qué no llegó (nunca pantalla en blanco)
$watch = <<<'HTML'
<script>(function(){var t=setTimeout(function(){if(window.SB_READY)return;var m=[];if(!window.SB)m.push('los archivos de la app');else if(window.SB_NET)m.push(window.SB_NET);else if(!window.MENU_BOOT&&!window.PANEL_BOOT)m.push('los datos del servidor (Supabase)');else if(!window.UI)m.push('los scripts de la app');else m.push('todas las partes de la página');var d=document.createElement('div');d.id='sbStuck';d.setAttribute('style','position:fixed;inset:0;z-index:999;display:grid;place-items:center;padding:24px;background:#fff;font:15px/1.5 system-ui,sans-serif;color:#18181b;text-align:center');d.innerHTML='<div style="max-width:340px"><b style="display:block;font-size:20px;margin-bottom:8px">La página no terminó de abrir</b><p style="margin:0 0 6px;color:#52525b">No llegaron '+m.join(', ')+'.</p><p style="margin:0 0 18px;color:#52525b">Revisa tu señal e inténtalo de nuevo.</p><button type="button" onclick="location.reload()" style="width:100%;height:48px;border:0;border-radius:12px;background:#18181b;color:#fff;font:600 15px system-ui,sans-serif">Intentar de nuevo</button></div>';(document.body||document.documentElement).appendChild(d);},12000);window.SB_DONE=function(){window.SB_READY=1;clearTimeout(t);var s=document.getElementById('sbStuck');if(s)s.remove();};})();</script>
HTML;

$pages = [
    'index.html' => ['tpl' => 'index.tpl.html', 'kind' => 'menu', 'scripts' => ['assets/js/common.js', 'assets/js/pedido.js']],
    'admin.html' => ['tpl' => 'admin.tpl.html', 'kind' => 'panel', 'scripts' => ['assets/js/common.js', 'assets/vendor/qrcode.js', 'assets/js/panel.js']],
];
foreach ($pages as $out => $p) {
    $h = (string) file_get_contents("$root/tools/{$p['tpl']}");
    $scripts = array_map($v, $p['scripts']);
    $pre = '<link rel="preconnect" href="' . htmlspecialchars(rtrim($cfg['url'], '/')) . '" crossorigin>';
    foreach ($scripts as $s) {
        $pre .= "\n  <link rel=\"preload\" as=\"script\" href=\"$s\">";
    }
    $h = strtr($h, [
        '{{WATCH}}' => $watch,
        '{{PRE}}' => $pre,
        '{{CONFIG}}' => json_encode(['url' => $cfg['url'], 'key' => $cfg['key']], JSON_UNESCAPED_SLASHES),
        '{{KIND}}' => $p['kind'],
        '{{SCRIPTS}}' => json_encode($scripts, JSON_UNESCAPED_SLASHES),
    ]);
    $h = preg_replace_callback('/\{\{v:([^}]+)\}\}/', fn($m) => $v($m[1]), $h);
    $h = preg_replace_callback('/\{\{icon:([a-z0-9-]+)\}\}/', fn($m) => $icon($m[1]), $h);
    file_put_contents("$root/$out", $h);
}

$manifest = [
    'id' => './', 'name' => 'Carnitas Don Chuy', 'short_name' => 'Don Chuy',
    'description' => 'Pedidos de carnitas y chicharrones Don Chuy: para recoger o a domicilio.',
    'lang' => 'es', 'start_url' => './', 'scope' => './', 'display' => 'standalone', 'orientation' => 'portrait',
    'background_color' => '#ffffff', 'theme_color' => '#ffffff',
    'icons' => [
        ['src' => 'assets/img/icon-192.png', 'sizes' => '192x192', 'type' => 'image/png', 'purpose' => 'any'],
        ['src' => 'assets/img/icon-512.png', 'sizes' => '512x512', 'type' => 'image/png', 'purpose' => 'any'],
        ['src' => 'assets/img/icon-maskable-512.png', 'sizes' => '512x512', 'type' => 'image/png', 'purpose' => 'maskable'],
    ],
];
file_put_contents("$root/manifest.webmanifest", json_encode($manifest, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT));
if (!is_file("$root/.nojekyll")) {
    file_put_contents("$root/.nojekyll", '');
}
echo "Listo: index.html, admin.html, manifest.webmanifest\n";
