document.addEventListener('DOMContentLoaded', function() {
    console.log('Task manager app loaded.');

    const addTaskForm = document.getElementById('addTaskForm');
    const taskListDiv = document.getElementById('taskList');

    // Function to load and display tasks
    function loadTasks() {
        fetch('api/get_tasks.php')
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    // Clear current task list
                    taskListDiv.innerHTML = '<h2>لیست تسک‌ها</h2>';

                    if (data.tasks.length === 0) {
                        taskListDiv.innerHTML += '<p>هیچ تسکی برای نمایش وجود ندارد.</p>';
                    } else {
                        // Create a list
                        const ul = document.createElement('ul');
                        data.tasks.forEach(task => {
                            const li = document.createElement('li');
                            li.innerHTML = `
                                <strong>${task.title}</strong> -
                                <span>سررسید: ${new Date(task.due_date).toLocaleString('fa-IR')}</span>
                                <p>${task.description || ''}</p>
                            `;
                            ul.appendChild(li);
                        });
                        taskListDiv.appendChild(ul);
                    }
                } else {
                    taskListDiv.innerHTML = `<p>خطا در بارگذاری تسک‌ها: ${data.message}</p>`;
                }
            })
            .catch(error => {
                console.error('Error:', error);
                taskListDiv.innerHTML = '<p>یک خطای غیرمنتظره در بارگذاری تسک‌ها رخ داد.</p>';
            });
    }

    // Add task form submission handler
    addTaskForm.addEventListener('submit', function(event) {
        event.preventDefault();

        const formData = new FormData(addTaskForm);
        const taskData = {
            title: formData.get('title'),
            description: formData.get('description'),
            due_date: formData.get('due_date')
        };

        fetch('api/add_task.php', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(taskData),
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                alert('تسک با موفقیت اضافه شد!');
                addTaskForm.reset();
                loadTasks(); // Refresh the task list
            } else {
                alert('خطا در افزودن تسک: ' + data.message);
            }
        })
        .catch((error) => {
            console.error('Error:', error);
            alert('یک خطای غیرمنتظره رخ داد.');
        });
    });

    // Initial load of tasks
    loadTasks();
});
