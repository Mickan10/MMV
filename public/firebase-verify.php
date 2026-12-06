<?php
// Verifierar en Firebase-ID-token (JWT) utan extra beroenden/Composer.
// Ersätter den tidigare statiska "UPLOAD_TOKEN"-nyckeln, som låg synlig i
// webbläsarens JS-kod och därför inte gav något riktigt skydd – vem som
// helst kunde kopiera den från Network-fliken och anropa skripten direkt.
// Nu måste anroparen skicka en giltig, signerad inloggningstoken för ett
// konto i det här Firebase-projektet (dvs. vara inloggad som admin).

define("FIREBASE_PROJECT_ID", "lokstallet-5147c");
define("FIREBASE_CERTS_URL", "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com");

function firebaseBase64UrlDecode($data) {
    $remainder = strlen($data) % 4;
    if ($remainder) {
        $data .= str_repeat("=", 4 - $remainder);
    }
    return base64_decode(strtr($data, "-_", "+/"));
}

function firebaseFetchGoogleCerts() {
    $cacheFile = sys_get_temp_dir() . "/lokstallet-firebase-certs.json";
    if (is_file($cacheFile) && (time() - filemtime($cacheFile)) < 3600) {
        $cached = json_decode(file_get_contents($cacheFile), true);
        if (is_array($cached) && $cached) return $cached;
    }

    $ch = curl_init(FIREBASE_CERTS_URL);
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 10]);
    $body = curl_exec($ch);
    curl_close($ch);

    $certs = json_decode((string) $body, true);
    if (!is_array($certs) || !$certs) return [];

    @file_put_contents($cacheFile, json_encode($certs));
    return $certs;
}

// Returnerar token-payloaden (array) om den är giltig, annars null.
function verifyFirebaseIdToken($idToken) {
    if (!$idToken || substr_count($idToken, ".") !== 2) return null;

    [$headerB64, $payloadB64, $sigB64] = explode(".", $idToken);

    $header = json_decode(firebaseBase64UrlDecode($headerB64), true);
    $payload = json_decode(firebaseBase64UrlDecode($payloadB64), true);
    $signature = firebaseBase64UrlDecode($sigB64);

    if (!is_array($header) || !is_array($payload) || !$signature) return null;
    if (($header["alg"] ?? "") !== "RS256" || empty($header["kid"])) return null;

    $certs = firebaseFetchGoogleCerts();
    $cert = $certs[$header["kid"]] ?? null;
    if (!$cert) return null;

    $publicKey = openssl_pkey_get_public($cert);
    if (!$publicKey) return null;

    $signedData = $headerB64 . "." . $payloadB64;
    $valid = openssl_verify($signedData, $signature, $publicKey, OPENSSL_ALGO_SHA256);
    if ($valid !== 1) return null;

    $now = time();
    if (($payload["exp"] ?? 0) < $now) return null;
    if (($payload["iat"] ?? $now + 1) > $now + 60) return null;
    if (($payload["aud"] ?? "") !== FIREBASE_PROJECT_ID) return null;
    if (($payload["iss"] ?? "") !== "https://securetoken.google.com/" . FIREBASE_PROJECT_ID) return null;
    if (empty($payload["sub"])) return null;

    return $payload;
}

// Läser "Authorization: Bearer <token>" från requesten och verifierar den.
// Avslutar requesten med 401/403 om den saknas eller är ogiltig.
function requireFirebaseAuth() {
    $authHeader = $_SERVER["HTTP_AUTHORIZATION"] ?? "";

    // Vissa serverkonfigurationer (CGI/FastCGI) tappar bort Authorization-headern
    // innan den når PHP via $_SERVER. getallheaders() är en reserv för det fallet.
    if (!$authHeader && function_exists("getallheaders")) {
        foreach (getallheaders() as $name => $value) {
            if (strcasecmp($name, "Authorization") === 0) {
                $authHeader = $value;
                break;
            }
        }
    }

    if (!preg_match('/^Bearer\s+(.+)$/i', $authHeader, $m)) {
        http_response_code(401);
        echo json_encode(["error" => "Inte inloggad."]);
        exit();
    }

    $payload = verifyFirebaseIdToken(trim($m[1]));
    if (!$payload) {
        http_response_code(403);
        echo json_encode(["error" => "Ej behörig."]);
        exit();
    }

    return $payload;
}
