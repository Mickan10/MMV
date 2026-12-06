<?php
header("Access-Control-Allow-Origin: https://www.lokstallett.se");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Content-Type: application/json");

if ($_SERVER["REQUEST_METHOD"] === "OPTIONS") {
    http_response_code(200);
    exit();
}

require __DIR__ . "/firebase-verify.php";
requireFirebaseAuth();

if (!isset($_FILES["image"])) {
    http_response_code(400);
    echo json_encode(["error" => "Ingen fil skickades."]);
    exit();
}

$file = $_FILES["image"];

// Validera filtyp
$allowed = ["image/jpeg", "image/pjpeg", "image/png", "image/webp", "image/gif"];
$finfo = finfo_open(FILEINFO_MIME_TYPE);
$mime = finfo_file($finfo, $file["tmp_name"]);
finfo_close($finfo);

if (!in_array($mime, $allowed)) {
    http_response_code(400);
    echo json_encode(["error" => "Otillåten filtyp. Använd JPG, PNG, WebP eller GIF."]);
    exit();
}

// Max 15 MB (bilden är redan förminskad i webbläsaren innan den når hit,
// men vissa detaljrika bilder, t.ex. konsertfoton med mycket brus, kan
// ändå bli några MB efter komprimering)
if ($file["size"] > 15 * 1024 * 1024) {
    http_response_code(400);
    echo json_encode(["error" => "Filen är för stor. Max 15 MB."]);
    exit();
}

// Skapa mapp om den inte finns
$uploadDir = __DIR__ . "/bilder/event/";
if (!is_dir($uploadDir)) {
    mkdir($uploadDir, 0755, true);
}

// Filändelsen sätts utifrån den verifierade MIME-typen ovan – ALDRIG utifrån
// filnamnet klienten skickar. Annars kunde en fil vars innehåll klarar
// bild-kontrollen men som döps t.ex. "bild.php" sparas med den ändelsen och
// riskera att köras som kod av servern.
$extByMime = [
    "image/jpeg" => "jpg",
    "image/pjpeg" => "jpg",
    "image/png" => "png",
    "image/webp" => "webp",
    "image/gif" => "gif",
];
$ext = $extByMime[$mime];
$filename = uniqid("event-", true) . "." . $ext;
$dest = $uploadDir . $filename;

if (!move_uploaded_file($file["tmp_name"], $dest)) {
    http_response_code(500);
    echo json_encode(["error" => "Kunde inte spara filen."]);
    exit();
}

$baseUrl = "https://www.lokstallett.se/bilder/event/" . $filename;
echo json_encode(["url" => $baseUrl]);
