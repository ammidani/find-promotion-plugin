<?php
// Include db config
// IMPORTANT: Make sure you have created your own db_config.php from the template
require_once 'db_config.php';

// Set header to return JSON
header('Content-Type: application/json');

// Array to hold the tasks
$tasks = [];

// Select all tasks, ordered by the newest first
$sql = "SELECT id, title, description, due_date, status, created_at FROM tasks ORDER BY created_at DESC";

if ($result = $mysqli->query($sql)) {
    if ($result->num_rows > 0) {
        while ($row = $result->fetch_assoc()) {
            $tasks[] = $row;
        }
        $result->free();
    }
    // Return tasks (even if empty)
    echo json_encode(['success' => true, 'tasks' => $tasks]);
} else {
    // Return error
    echo json_encode(['success' => false, 'message' => 'خطا در دریافت تسک‌ها: ' . $mysqli->error]);
}

// Close connection
$mysqli->close();
?>
