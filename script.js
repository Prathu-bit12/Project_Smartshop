const SYSTEM_DATE = new Date("2026-03-24");
const RETURN_WINDOW_DAYS = 14;

// --- EXPANDED DATASET ---
const db = {
    "SS-101": { name: "Prathamesh", orders: [{ item: "Streax Hair Kit", status: "Delivered", date: "2026-03-20", returnable: true }] },
    "SS-102": { name: "Suresh", orders: [{ item: "Face Wash", status: "Delivered", date: "2026-03-01", returnable: true }] },
    "SS-103": { name: "Madhura", orders: [{ item: "Hygiene Pack", status: "Shipped", date: "N/A", returnable: false }] },
    "SS-104": { name: "Riya", orders: [{ item: "Wireless Earbuds", status: "Out for Delivery", date: "2026-03-24", returnable: true }] },
    "SS-105": { name: "Chaitali", orders: [{ item: "Gaming Mouse", status: "Delivered", date: "2026-03-22", returnable: true }] },
    "SS-106": { name: "Gangadhar", orders: [{ item: "Mechanical Keyboard", status: "Processing", date: "N/A", returnable: true }] },
    "SS-107": { name: "Loshitha", orders: [{ item: "Skincare Set", status: "Cancelled", date: "2026-03-18", returnable: false }] }
};

let userIntent = "";
let currentOrderId = "New Session";
let currentChatLog = []; 
let savedChats = JSON.parse(localStorage.getItem('smartshop_history')) || [];
let isProcessing = false;

// --- CRITICAL CHANGE: AUTO-DETECT ORDER FROM URL ---
window.onload = () => { 
    renderHistory(); 
    createNewChat(); 

    // Check if the URL has ?orderid=SS-XXX
    const urlParams = new URLSearchParams(window.location.search);
    const preFilledId = urlParams.get('orderid');

    if (preFilledId) {
        setTimeout(() => {
            addMessage("bot", `Hello! I've detected a request for Order <b>${preFilledId.toUpperCase()}</b>.`);
            userIntent = "RETURN"; // Automatically set intent to Return
            handleAction("CHECK", preFilledId.toUpperCase());
        }, 1200); 
    }
};

document.addEventListener('click', (e) => {
    if (e.target.id === 'sendBtn' || e.target.closest('#sendBtn')) { handleInput(); return; }
    const target = e.target.closest('[data-action]');
    if (target && !isProcessing && !target.classList.contains('disabled')) {
        disableSiblings(target);
        handleAction(target.getAttribute('data-action'), target.getAttribute('data-val'));
    }
});

function disableSiblings(clickedBtn) {
    const container = clickedBtn.parentElement;
    const buttons = container.querySelectorAll('.outline-chip');
    buttons.forEach(btn => {
        btn.classList.add('disabled');
        if (btn === clickedBtn) { btn.style.opacity = "1"; btn.style.fontWeight = "bold"; }
    });
}

function handleAction(action, data) {
    if (isProcessing) return;
    isProcessing = true;

    if (action === "MENU") {
        userIntent = data;
        if (data === "FAQ") {
            addMessage("bot", "Please select a category:");
            renderQuickReplies([{label: "Refunds", action: "FAQ_ANS", val: "REFUND"}, {label: "Shipping", action: "FAQ_ANS", val: "TIME"}]);
        } else {
            addMessage("bot", `Please enter your **Order ID** for ${data.toLowerCase()}.`);
        }
    } 
    else if (action === "CHECK") {
        showLoader(true);
        setTimeout(() => {
            showLoader(false);
            const order = db[data]?.orders[0];
            
            // --- WRONG ID HANDLING ---
            if (!order) {
                addMessage("bot", `
                    <div class="error-msg" style="padding: 12px; border-radius: 12px; border: 1.5px solid #ff4d4d; background: #fff5f5; color: #cc0000;">
                        <i class="fa-solid fa-circle-exclamation"></i> <strong>Order Not Found</strong><br>
                        We couldn't find details for <b>${data}</b>. Please check your ID and try again.
                    </div>
                `);
                isProcessing = false; 
                return;
            }

            currentOrderId = data; 
            if (userIntent === "TRACKING" || userIntent === "") {
                addMessage("bot", `📦 **Status:** ${order.status}<br>Item: ${order.item}<br>${order.status === 'Delivered' ? 'Date: ' + order.date : 'ETA: March 28th'}`);
                askResolution();
            } 
            else if (userIntent === "RETURN") {
                const delDate = new Date(order.date);
                const diff = Math.ceil(Math.abs(SYSTEM_DATE - delDate) / (1000*60*60*24));
                if (order.status !== "Delivered") { addMessage("bot", "Returns only after delivery."); askResolution(); }
                else if (!order.returnable) { addMessage("bot", "Non-returnable item."); askResolution(); }
                else if (diff > RETURN_WINDOW_DAYS) { addMessage("bot", `Window expired ${diff} days ago.`); askResolution(); }
                else {
                    addMessage("bot", "Found your order! Select reason for return:");
                    renderQuickReplies([{label: "Wrong Item", action: "REASON", val: "Wrong"}, {label: "Defective", action: "REASON", val: "Defect"}]);
                }
            }
            else if (userIntent === "COMPLAINT") {
                addMessage("bot", `Found order for **${order.item}**. What's the issue?`);
                renderQuickReplies([{label: "Late Delivery", action: "TICKET", val: "Delay"}, {label: "Damaged Item", action: "TICKET", val: "Damage"}]);
            }
        }, 800);
    }
    else if (action === "REASON") {
        addMessage("bot", "Select refund mode:");
        renderQuickReplies([{label: "UPI", action: "PAYMENT_MODE", val: "UPI"}, {label: "Bank", action: "PAYMENT_MODE", val: "Bank"}, {label: "Source", action: "PAYMENT_MODE", val: "Source"}]);
    }
    else if (action === "PAYMENT_MODE") {
        addMessage("bot", `Ticket #SR${Math.floor(Math.random()*9000)} raised. Refund processed 48h after pickup.`);
        askResolution();
    }
    else if (action === "TICKET") {
        addMessage("bot", `Ticket #CMP${Math.floor(Math.random()*9000)} raised for **${data}**. Support will call in 24h.`);
        askResolution();
    }
    else if (action === "FAQ_ANS") {
        addMessage("bot", data === "REFUND" ? "Refunds take 48h after pickup." : "Shipping takes 3-5 days.");
        askResolution();
    }
    else if (action === "YES") { 
        addMessage("bot", "Glad to help! Chat saved to history."); 
        autoSaveChat(); 
    }
    else if (action === "NO") {
        addMessage("bot", `
            <div style="text-align: left;">
                <p>We apologize for the inconvenience 😔</p>
                <div style="background: #f8f9fa; border-left: 4px solid #ff006e; padding: 10px; border-radius: 8px; margin-top:10px;">
                    <strong>Email:</strong><br>
                    <span style="color: #ff006e;">support@smartshop.com</span><br><br>
                    <strong>Helpline:</strong><br>
                    <span>1800-SMART-SHOP</span>
                </div>
            </div>
        `);
        autoSaveChat();
    }
    setTimeout(() => { isProcessing = false; }, 400);
}

function handleInput() {
    const input = document.getElementById('userInput');
    const val = input.value.trim().toUpperCase();
    if (!val) return;
    addMessage("user", val);
    input.value = "";
    if (db[val] || val.startsWith("SS-")) handleAction("CHECK", val);
    else if (userIntent === "") addMessage("bot", "Please select a service first.");
}

function addMessage(type, text) {
    const win = document.getElementById('chat-window');
    win.innerHTML += `<div class="message ${type}-msg">${text}</div>`;
    win.scrollTop = win.scrollHeight;
    currentChatLog.push({type, text});
}

function renderQuickReplies(opts) {
    let h = `<div class="chip-container">`;
    opts.forEach(o => h += `<button class="outline-chip" data-action="${o.action}" data-val="${o.val}">${o.label}</button>`);
    addMessage("bot", h + `</div>`);
}

function askResolution() {
    addMessage("bot", "Was your query resolved?");
    renderQuickReplies([{label: "Yes", action: "YES"}, {label: "No", action: "NO"}]);
}

function showLoader(s) { document.getElementById('typing-indicator').style.display = s ? "flex" : "none"; }
function toggleHistory() { document.getElementById('history-overlay').classList.toggle('active'); }
function closeHistoryOnBackground(e) { if(e.target.id === "history-overlay") toggleHistory(); }

function createNewChat() {
    document.getElementById('chat-window').innerHTML = "";
    currentChatLog = [];
    currentOrderId = "New Session";
    userIntent = "";
    addMessage("bot", "How can I assist you today?");
    renderQuickReplies([
        {label: "Track Order", action: "MENU", val: "TRACKING"}, 
        {label: "Return Item", action: "MENU", val: "RETURN"}, 
        {label: "Complaint", action: "MENU", val: "COMPLAINT"}, 
        {label: "FAQs", action: "MENU", val: "FAQ"}
    ]);
    const overlay = document.getElementById('history-overlay');
    if(overlay && overlay.classList.contains('active')) toggleHistory();
}

function autoSaveChat() {
    if (currentChatLog.length < 3) return;
    const newSave = { 
        id: Date.now(), 
        title: currentOrderId !== "New Session" ? `Order: ${currentOrderId}` : "Support Session", 
        data: [...currentChatLog] 
    };
    savedChats.unshift(newSave);
    localStorage.setItem('smartshop_history', JSON.stringify(savedChats.slice(0, 10)));
    renderHistory();
}

function renderHistory() {
    const list = document.getElementById('history-list');
    if(!list) return;
    list.innerHTML = savedChats.length > 0 ? savedChats.map(c => `
        <div class="history-item" onclick="viewSavedChat(${c.id})">
            <i class="fa-regular fa-clock"></i> ${c.title}
        </div>
    `).join('') : '<p style="color:#aaa;font-size:12px;text-align:center;margin-top:20px;">No history</p>';
}

function viewSavedChat(id) {
    const chat = savedChats.find(c => c.id === id);
    if (!chat) return;
    document.getElementById('chat-window').innerHTML = "";
    chat.data.forEach(m => {
        const win = document.getElementById('chat-window');
        win.innerHTML += `<div class="message ${m.type}-msg">${m.text}</div>`;
    });
    toggleHistory();
}

function clearHistory() {
    if(confirm("Wipe all saved chats?")) {
        savedChats = [];
        localStorage.removeItem('smartshop_history');
        renderHistory();
    }
}
