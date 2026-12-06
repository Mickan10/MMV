<?php
header("Access-Control-Allow-Origin: https://www.lokstallett.se");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER["REQUEST_METHOD"] === "OPTIONS") {
    http_response_code(200);
    exit();
}

require __DIR__ . "/firebase-verify.php";
requireFirebaseAuth();

// Nortic har inget officiellt API. Det här läser av samma interna
// AJAX-anrop som tickets.nortic.se/ticket/organizer/{id} själv använder
// för att bygga sin eventlista. Om Nortic gör om sin sida kan det här
// sluta fungera och behöva uppdateras.
const NORTIC_ORGANIZER_ID = "4659";

$url = "https://tickets.nortic.se/dagny/ajax/organizer/eventcards/" . NORTIC_ORGANIZER_ID;

$ch = curl_init($url);
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 15,
    CURLOPT_USERAGENT => "Mozilla/5.0 (compatible; LokstalletSiteSync/1.0)",
]);
$html = curl_exec($ch);
$status = curl_getinfo($ch, CURLINFO_HTTP_CODE);
$curlError = curl_error($ch);
curl_close($ch);

if ($html === false || $status !== 200) {
    http_response_code(502);
    echo json_encode(["error" => "Kunde inte nå Nortic: " . ($curlError ?: "HTTP $status")]);
    exit();
}

// Dela upp HTML:en i ett block per event. Måste delas vid "grid-item"
// (inte vid data-event) eftersom data-filtertags (som innehåller datumet)
// ligger på den omslutande grid-item-diven, FÖRE data-event – annars hamnar
// varje events datum fel, på nästa kort i listan.
$blocks = preg_split('/(?=<div class="grid-item")/', $html);

$events = [];
foreach ($blocks as $block) {
    if (!preg_match('/data-event="(\d+)"/', $block, $idMatch)) continue;
    $id = $idMatch[1];

    $title = null;
    if (preg_match('/<h3>\s*(.*?)\s*<\/h3>/s', $block, $m)) {
        $title = trim(html_entity_decode(strip_tags($m[1]), ENT_QUOTES, "UTF-8"));
    }

    $date = null;
    if (preg_match('/data-filtertags="[^"]*?\|\|[^"]*?\|\|(\d{4}-\d{2}-\d{2})/', $block, $m)) {
        $date = $m[1];
    }

    if (!$title || !$date) continue;

    $location = null;
    if (preg_match('/<div class="place">\s*(.*?)\s*<\/div>/s', $block, $m)) {
        $location = trim(html_entity_decode(strip_tags($m[1]), ENT_QUOTES, "UTF-8"));
    }

    $events[] = [
        "noticEventId" => $id,
        "title" => $title,
        "date" => $date,
        "location" => $location,
        // Inget "&type=thumbnail" här - det tvingar fram en nedskalad
        // 350x200-bild. Utan den parametern omdirigerar Nortic till bilden
        // i originalstorlek istället, vilket ser mycket bättre ut i
        // startsidans stora karusell.
        "image" => "https://branding.nortic.io/organizer/" . NORTIC_ORGANIZER_ID . "/event/" . $id . "?redirect",
        "link" => "https://tickets.nortic.se/ticket/event/" . $id,
    ];
}

echo json_encode(["events" => $events]);
