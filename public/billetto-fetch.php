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

require __DIR__ . "/billetto-config.php";

// Datum/tid kommer i UTC ("...Z") – räkna om till svensk lokaltid.
function toLocalDateTime($iso) {
    if (!$iso) return [null, null];
    try {
        $dt = new DateTime($iso, new DateTimeZone("UTC"));
        $dt->setTimezone(new DateTimeZone("Europe/Stockholm"));
        return [$dt->format("Y-m-d"), $dt->format("H:i")];
    } catch (Exception $e) {
        return [null, null];
    }
}

function billettoApiGet($url) {
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER => [
            "Api-Keypair: " . BILLETTO_ACCESS_KEY_ID . ":" . BILLETTO_ACCESS_KEY_SECRET,
        ],
        CURLOPT_TIMEOUT => 15,
    ]);
    $response = curl_exec($ch);
    $status = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $curlError = curl_error($ch);
    curl_close($ch);
    return [$response, $status, $curlError];
}

// ?list=1 – listar Lokstallets egna kommande, publicerade Billetto-event,
// så man kan välja ett istället för att leta upp länk/id för hand.
// Billetto begränsar alltid svaret till ett fåtal event per sida (verkar
// strunta i per_page över ~10), så vi måste bläddra via next_url för att
// få med alla – annars missas event som ligger längre ner i listan.
if (isset($_GET["list"])) {
    $events = [];
    $url = "https://billetto.se/api/v3/organiser/events?per_page=100";
    $now = new DateTime("now", new DateTimeZone("UTC"));

    for ($page = 0; $page < 20 && $url; $page++) {
        [$response, $status, $curlError] = billettoApiGet($url);
        if ($response === false || $status !== 200) {
            http_response_code(502);
            echo json_encode(["error" => "Kunde inte nå Billetto: " . ($curlError ?: "HTTP $status")]);
            exit();
        }

        $data = json_decode($response, true);
        if (!is_array($data) || !isset($data["data"])) break;

        foreach ($data["data"] as $event) {
            if (($event["state"] ?? "") !== "published") continue;

            $startsAt = $event["starts_at"] ?? null;
            if (!$startsAt) continue;
            try {
                $startDt = new DateTime($startsAt, new DateTimeZone("UTC"));
            } catch (Exception $e) {
                continue;
            }
            if ($startDt < $now) continue; // bara kommande event

            [$date, $time] = toLocalDateTime($startsAt);
            $events[] = [
                "billettoEventId" => $event["id"] ?? null,
                "title" => $event["name"] ?? "",
                "image" => $event["image_url"] ?? "",
                "date" => $date,
                "time" => $time,
                "link" => $event["public_url"] ?? "",
            ];
        }

        $url = (!empty($data["has_more"]) && !empty($data["next_url"])) ? $data["next_url"] : null;
    }

    usort($events, fn($a, $b) => strcmp($a["date"] ?? "", $b["date"] ?? ""));

    echo json_encode(["events" => $events]);
    exit();
}

// Ta emot antingen ?id=1981656 eller ?url=https://billetto.se/e/.../1981656
$id = isset($_GET["id"]) ? trim($_GET["id"]) : "";
if (!$id && isset($_GET["url"])) {
    if (preg_match('/billetto\.[a-z]{2,3}(?:\/[a-z]{2})?\/e\/[^\/?#]*?-?(\d+)(?:[\/?#]|$)/i', $_GET["url"], $m)) {
        $id = $m[1];
    }
}

if (!$id || !ctype_digit($id)) {
    http_response_code(400);
    echo json_encode(["error" => "Ogiltigt eller saknat event-id/länk."]);
    exit();
}

$apiUrl = "https://billetto.se/api/v3/organiser/events/" . urlencode($id) . "?expand=location";

[$response, $status, $curlError] = billettoApiGet($apiUrl);

if ($response === false) {
    http_response_code(502);
    echo json_encode(["error" => "Kunde inte nå Billetto: " . $curlError]);
    exit();
}

$event = json_decode($response, true);

if ($status !== 200 || !is_array($event)) {
    http_response_code($status >= 400 ? $status : 502);
    echo json_encode(["error" => "Billetto svarade med fel.", "details" => $event]);
    exit();
}

[$date, $time] = toLocalDateTime($event["starts_at"] ?? null);

echo json_encode([
    "billettoEventId" => $event["id"] ?? $id,
    "title" => $event["name"] ?? "",
    "image" => $event["image_url"] ?? "",
    "date" => $date,
    "time" => $time,
    "location" => $event["location"]["name"] ?? "",
    "link" => $event["public_url"] ?? "",
    "state" => $event["state"] ?? "",
]);
