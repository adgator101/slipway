function encode_env($value) {
    if ($value === "" || preg_match('/[\s#"\'\\\\]/', $value)) {
        return '"' . str_replace(['\\', '"'], ['\\\\', '\\"'], $value) . '"';
    }
    return $value;
}

$file = ".env";
$lines = file($file, FILE_IGNORE_NEW_LINES);
$updates = [
    "APP_URL" => getenv("APP_URL_ENV"),
    "DB_CONNECTION" => "mysql",
    "DB_HOST" => "127.0.0.1",
    "DB_PORT" => "3306",
    "DB_DATABASE" => getenv("DB_NAME_ENV"),
    "DB_USERNAME" => getenv("DB_USER_ENV"),
    "DB_PASSWORD" => getenv("DB_PASS_ENV"),
];
$found = [];
foreach ($lines as &$line) {
    foreach ($updates as $key => $value) {
        if (preg_match("/^#?\s*" . preg_quote($key, "/") . "=/", $line)) {
            $line = $key . "=" . encode_env((string) $value);
            $found[$key] = true;
            break;
        }
    }
}
unset($line);
foreach ($updates as $key => $value) {
    if (!isset($found[$key])) {
        $lines[] = $key . "=" . encode_env((string) $value);
    }
}
file_put_contents($file, implode(PHP_EOL, $lines) . PHP_EOL);
