<?php
// Include db config
require_once 'db_config.php';

// Set header to return JSON
header('Content-Type: application/json');

// Get the posted data.
$data = json_decode(file_get_contents("php://input"));

// Check for required fields
if (!isset($data->title) || !isset($data->due_date)) {
    echo json_encode(['success' => false, 'message' => 'مقادیر عنوان و زمان سررسید الزامی هستند.']);
    exit;
}

// Sanitize the data
$title = $mysqli->real_escape_string($data->title);
$description = isset($data->description) ? $mysqli->real_escape_string($data->description) : '';
$dueDate = $mysqli->real_escape_string($data->due_date);
$userId = isset($data->user_id) ? (int)$data->user_id : null;

// Prepare an insert statement
$sql = "INSERT INTO tasks (title, description, due_date, user_id) VALUES (?, ?, ?, ?)";

if ($stmt = $mysqli->prepare($sql)) {
    // Bind variables to the prepared statement as parameters
    $stmt->bind_param("sssi", $title, $description, $dueDate, $userId);

    // Attempt to execute the prepared statement
    if ($stmt->execute()) {
        echo json_encode(['success' => true, 'message' => 'تسک با موفقیت اضافه شد.']);
    } else {
        echo json_encode(['success' => false, 'message' => 'خطا در افزودن تسک: ' . $stmt->error]);
    }

    // Close statement
    $stmt->close();
} else {
    echo json_encode(['success' => false, 'message' => 'خطا در آماده‌سازی کوئری: ' . $mysqli->error]);
}

// Close connection
$mysqli->close();
?>
