const baseUrl = process.env.SMOKE_BASE_URL ?? "http://localhost:5000/api/v1";
const email = process.env.SMOKE_EMAIL ?? "master.admin@office.local";
const password = process.env.SMOKE_PASSWORD ?? "ChangeMeNow123!";

const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};

const request = async (path, { method = "GET", token, body } = {}) => {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });

  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(`${method} ${path} failed (${response.status}): ${json.message ?? "Unknown error"}`);
  }
  return json;
};

const run = async () => {
  const login = await request("/auth/login", {
    method: "POST",
    body: { email, password }
  });

  const token = login?.data?.token;
  const userId = login?.data?.user?.id;
  assert(token, "Missing token from login response");
  assert(userId, "Missing user id from login response");
  console.log("Auth OK");

  const suffix = Date.now().toString().slice(-6);

  const client = await request("/clients", {
    method: "POST",
    token,
    body: {
      companyName: `Smoke Client ${suffix}`,
      contactPerson: "Smoke Tester",
      email: `smoke${suffix}@example.com`,
      phone: "9999999999",
      stage: "lead",
      source: "smoke-test"
    }
  });
  const clientId = client?.data?._id;
  assert(clientId, "Client creation failed");
  await request(`/clients/${clientId}`, { method: "PATCH", token, body: { stage: "qualified" } });
  console.log("Clients OK");

  const project = await request("/projects", {
    method: "POST",
    token,
    body: {
      name: `Smoke Project ${suffix}`,
      code: `SMK${suffix}`,
      clientId,
      managerId: userId,
      status: "active",
      progress: 20
    }
  });
  const projectId = project?.data?._id;
  assert(projectId, "Project creation failed");
  await request(`/projects/${projectId}`, { method: "PATCH", token, body: { progress: 35 } });
  console.log("Projects OK");

  const task = await request("/tasks", {
    method: "POST",
    token,
    body: {
      title: `Smoke Task ${suffix}`,
      projectId,
      assignedTo: userId,
      status: "todo",
      priority: "high"
    }
  });
  const taskId = task?.data?._id;
  assert(taskId, "Task creation failed");
  await request(`/tasks/${taskId}`, { method: "PATCH", token, body: { status: "in_progress" } });
  await request(`/tasks/${taskId}/assign`, { method: "PATCH", token, body: { assignedTo: userId } });
  console.log("Tasks OK");

  const ticket = await request("/tickets", {
    method: "POST",
    token,
    body: {
      title: `Smoke Ticket ${suffix}`,
      description: "Smoke test ticket",
      category: "it",
      priority: "medium"
    }
  });
  const ticketId = ticket?.data?._id;
  assert(ticketId, "Ticket creation failed");
  await request(`/tickets/${ticketId}`, { method: "PATCH", token, body: { status: "in_progress" } });
  await request(`/tickets/${ticketId}/assign`, { method: "PATCH", token, body: { assignedTo: userId } });
  console.log("Tickets OK");

  const worklog = await request("/worklogs", {
    method: "POST",
    token,
    body: {
      taskId,
      date: new Date().toISOString(),
      hours: 2,
      update: "Smoke worklog entry"
    }
  });
  const worklogId = worklog?.data?._id;
  assert(worklogId, "Worklog creation failed");
  await request(`/worklogs/${worklogId}/self`, { method: "PATCH", token, body: { hours: 3, update: "Smoke worklog updated" } });
  await request(`/worklogs/${worklogId}`, { method: "PATCH", token, body: { status: "reviewed", managerReview: "Looks good" } });
  console.log("Worklogs OK");

  const leave = await request("/leaves", {
    method: "POST",
    token,
    body: {
      type: "casual",
      fromDate: new Date().toISOString(),
      toDate: new Date(Date.now() + 86400000).toISOString(),
      reason: "Smoke leave"
    }
  });
  const leaveId = leave?.data?._id;
  assert(leaveId, "Leave creation failed");
  await request(`/leaves/${leaveId}`, { method: "PATCH", token, body: { status: "approved" } });
  console.log("Leaves OK");

  const event = await request("/calendar", {
    method: "POST",
    token,
    body: {
      title: `Smoke Event ${suffix}`,
      type: "general",
      startsAt: new Date().toISOString()
    }
  });
  const eventId = event?.data?._id;
  assert(eventId, "Calendar event creation failed");
  await request(`/calendar/${eventId}`, { method: "PATCH", token, body: { type: "meeting" } });
  console.log("Calendar OK");

  const notification = await request("/notifications", {
    method: "POST",
    token,
    body: {
      title: `Smoke Notification ${suffix}`,
      body: "Smoke notification body",
      type: "general"
    }
  });
  const notificationId = notification?.data?._id;
  assert(notificationId, "Notification creation failed");
  await request(`/notifications/${notificationId}`, { method: "PATCH", token, body: { isRead: true } });
  console.log("Notifications OK");

  const conversation = await request("/chat/conversations", {
    method: "POST",
    token,
    body: { type: "direct", title: `Smoke Chat ${suffix}`, participants: [] }
  });
  const conversationId = conversation?.data?._id;
  assert(conversationId, "Conversation creation failed");
  const message = await request("/chat/messages", {
    method: "POST",
    token,
    body: { conversationId, content: "Smoke chat message" }
  });
  const messageId = message?.data?._id;
  assert(messageId, "Message creation failed");
  await request(`/chat/messages/${messageId}/seen`, { method: "PATCH", token });
  console.log("Chat OK");

  await request("/attendance/punch-in", { method: "POST", token });
  await request("/attendance/punch-out", { method: "POST", token });
  console.log("Attendance OK");

  await request(`/calendar/${eventId}`, { method: "DELETE", token });
  await request(`/tasks/${taskId}`, { method: "DELETE", token });
  await request(`/projects/${projectId}`, { method: "DELETE", token });
  await request(`/clients/${clientId}`, { method: "DELETE", token });
  console.log("Cleanup OK");

  console.log("Smoke test suite passed.");
};

run().catch((error) => {
  console.error(`Smoke test suite failed: ${error.message}`);
  process.exit(1);
});
