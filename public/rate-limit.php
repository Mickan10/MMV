<?php
// Enkel IP-baserad rate-limit för publika formulär (kontakt/bokning), så att
// samma avsändare inte kan skicka obegränsat många mejl på kort tid och
// missbruka formulären som skräppost-relä eller för att spamma inkorgen.

function enforceRateLimit($bucket, $maxRequests, $windowSeconds) {
    $ip = $_SERVER["HTTP_X_FORWARDED_FOR"] ?? $_SERVER["REMOTE_ADDR"] ?? "unknown";
    $ip = trim(explode(",", $ip)[0]);

    $dir = sys_get_temp_dir() . "/lokstallet-ratelimit";
    if (!is_dir($dir)) @mkdir($dir, 0700, true);

    $file = $dir . "/" . preg_replace('/[^a-z0-9_-]/i', "_", $bucket) . "-" . md5($ip) . ".json";

    $fp = @fopen($file, "c+");
    if (!$fp) return; // kan inte spåra på servern – släpp igenom hellre än att krascha formuläret

    flock($fp, LOCK_EX);
    $raw = stream_get_contents($fp);
    $hits = $raw ? json_decode($raw, true) : [];
    if (!is_array($hits)) $hits = [];

    $now = time();
    $hits = array_values(array_filter($hits, function ($t) use ($now, $windowSeconds) {
        return $t > $now - $windowSeconds;
    }));

    if (count($hits) >= $maxRequests) {
        flock($fp, LOCK_UN);
        fclose($fp);
        http_response_code(429);
        echo json_encode(["success" => false, "message" => "För många förfrågningar. Försök igen om en stund."]);
        exit();
    }

    $hits[] = $now;
    ftruncate($fp, 0);
    rewind($fp);
    fwrite($fp, json_encode($hits));
    flock($fp, LOCK_UN);
    fclose($fp);
}
