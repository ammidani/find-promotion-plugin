<?php
// Include db config
require_once 'db_config.php';

echo "Checking for upcoming tasks...\n";

// Find tasks due in the next 24 hours that are not yet completed
$sql = "SELECT id, title, due_date FROM tasks WHERE due_date BETWEEN NOW() AND NOW() + INTERVAL 1 DAY AND status != 'completed'";

if ($result = $mysqli->query($sql)) {
    if ($result->num_rows > 0) {
        echo "Found " . $result->num_rows . " upcoming task(s):\n";
        while ($row = $result->fetch_assoc()) {
            // In a real application, you would send an email or a push notification here.
            // For now, we'll just print the information.
            echo "  - Task ID: " . $row['id'] . ", Title: '" . $row['title'] . "', Due Date: " . $row['due_date'] . "\n";
        }
        $result->free();
    } else {
        echo "No upcoming tasks found.\n";
    }
} else {
    echo "ERROR: Could not able to execute $sql. " . $mysqli->error;
}

// Close connection
$mysqli->close();
?>
