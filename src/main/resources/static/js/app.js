// Fix My City - Client Application Logic (Bengaluru)

// Global State
let currentUser = JSON.parse(localStorage.getItem('currentUser')) || null;
let currentSocket = null;
let stompClient = null;
let mainMap = null;
let previewMap = null;
let activeMarkers = {};
let selectedIssue = null;
let categoryChart = null;
let statusChart = null;

// API Base URL
const API_URL = '/api';

// -------------------------------------------------------------
// 1. LANDING PAGE & COMMON WORKFLOWS
// -------------------------------------------------------------

// Page loader fadeout
window.addEventListener('load', () => {
    const loader = document.getElementById('loading-screen');
    if (loader) {
        setTimeout(() => {
            loader.classList.add('fade-out');
        }, 1500); // 1.5s to show off company logo and AI city graphics
    }
});

// Initialize landing preview map
if (document.getElementById('preview-map')) {
    document.addEventListener('DOMContentLoaded', () => {
        // Center on MG Road Bengaluru
        previewMap = L.map('preview-map', { zoomControl: false, attributionControl: false }).setView([12.9716, 77.5946], 13);
        L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
            maxZoom: 19
        }).addTo(previewMap);
        
        // Add a few decorative markers
        L.marker([12.9716, 77.5946]).addTo(previewMap).bindPopup('<b>MG Road:</b> Pothole Reported.').openPopup();
        L.marker([12.9784, 77.5906]).addTo(previewMap).bindPopup('<b>Shivajinagar:</b> Water Overflow.');
        L.marker([12.9616, 77.6146]).addTo(previewMap).bindPopup('<b>Indiranagar:</b> Traffic Bottleneck.');

        // Initialize larger map in the map page tab if present
        initLiveIssuesMap();
    });
}

function initLiveIssuesMap() {
    const liveMapDiv = document.getElementById('live-issues-map');
    if (!liveMapDiv) return;

    const liveMap = L.map('live-issues-map').setView([12.9716, 77.5946], 12);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap'
    }).addTo(liveMap);

    // Fetch and show issues
    fetch(`${API_URL}/issues`)
        .then(res => res.json())
        .then(issues => {
            issues.forEach(issue => {
                const color = getCategoryColor(issue.category);
                const marker = L.circleMarker([issue.latitude, issue.longitude], {
                    radius: 8,
                    fillColor: color,
                    color: '#FFF',
                    weight: 2,
                    opacity: 1,
                    fillOpacity: 0.8
                }).addTo(liveMap);
                
                marker.bindPopup(`
                    <div style="font-family:'Outfit', sans-serif;">
                        <h4 style="font-weight:700; margin-bottom:4px;">${issue.title}</h4>
                        <span style="font-size:0.75rem; background:rgba(0,0,0,0.05); padding:2px 6px; border-radius:4px; font-weight:600;">${issue.category}</span>
                        <p style="font-size:0.8rem; color:#64748B; margin-top:8px;">${issue.locationName || 'Bengaluru'}</p>
                        <p style="font-size:0.8rem; font-weight:600; color:var(--blue-accent); margin-top:4px;">Status: ${issue.status}</p>
                    </div>
                `);
            });
        });
}

// Navigation between landing pages (Home vs Map Page)
function navigateToPage(pageId) {
    document.querySelectorAll('.page-container').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-links a').forEach(a => a.classList.remove('active'));
    
    const page = document.getElementById(pageId);
    if (page) page.classList.add('active');
    
    if (pageId === 'landing-page') {
        document.getElementById('nav-home').classList.add('active');
    } else if (pageId === 'landing-map-page') {
        document.getElementById('nav-live-map').classList.add('active');
        setTimeout(() => {
            window.dispatchEvent(new Event('resize'));
        }, 100);
    }
}

function scrollToFeatures() {
    navigateToPage('landing-page');
    document.getElementById('features').scrollIntoView({ behavior: 'smooth' });
}

// Modal open/close
function openModal(modalId) {
    document.getElementById(modalId).classList.add('active');
}

function closeModal(modalId) {
    document.getElementById(modalId).classList.remove('active');
}

// Handle login
function handleLogin(event) {
    event.preventDefault();
    const username = document.getElementById('login-username').value;
    const password = document.getElementById('login-password').value;

    fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
    })
    .then(res => {
        if (!res.ok) throw new Error('Authentication failed');
        return res.json();
    })
    .then(user => {
        localStorage.setItem('currentUser', JSON.stringify(user));
        closeModal('login-modal');
        alert(`Welcome back, ${user.username}!`);
        
        // Redirect based on role
        if (user.role === 'ADMIN') {
            window.location.href = 'admin.html';
        } else {
            window.location.href = 'dashboard.html';
        }
    })
    .catch(err => {
        alert('Invalid credentials. Please try again.');
    });
}

// Handle register
function handleRegister(event) {
    event.preventDefault();
    const username = document.getElementById('reg-username').value;
    const email = document.getElementById('reg-email').value;
    const password = document.getElementById('reg-password').value;
    const role = document.getElementById('reg-role').value;

    fetch(`${API_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, password, role })
    })
    .then(res => {
        if (!res.ok) return res.json().then(e => { throw new Error(e.message) });
        return res.json();
    })
    .then(user => {
        alert('Account registered successfully! Please log in.');
        closeModal('register-modal');
        openModal('login-modal');
    })
    .catch(err => {
        alert(`Registration failed: ${err.message}`);
    });
}

function logout() {
    localStorage.removeItem('currentUser');
    window.location.href = 'index.html';
}

// Helper color function
function getCategoryColor(cat) {
    switch (cat ? cat.toLowerCase() : '') {
        case 'pothole': return '#EF4444';     // red
        case 'waste': return '#F59E0B';       // orange
        case 'streetlight': return '#2563EB'; // blue
        case 'water': return '#10B981';       // green
        case 'accident': return '#8B5CF6';    // purple
        case 'traffic': return '#EC4899';     // pink
        default: return '#64748B';
    }
}

// -------------------------------------------------------------
// 2. CITIZEN DASHBOARD LOGIC
// -------------------------------------------------------------
function initDashboard() {
    // Check authentication
    if (!currentUser) {
        window.location.href = 'index.html';
        return;
    }
    
    // Fill header profiles
    document.getElementById('header-username').textContent = currentUser.username;
    document.getElementById('header-points').textContent = `${currentUser.points} XP`;
    document.getElementById('header-avatar').textContent = currentUser.username.charAt(0).toUpperCase();

    // Set Date
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    document.getElementById('dashboard-date').textContent = new Date().toLocaleDateString('en-US', options);

    // Initialize map
    initDashboardMap();
    
    // Load dashboard elements
    loadDashboardStats();
    loadActivityFeed();
    loadLeaderboard();

    // Connect WebSocket
    connectWebSockets();
}

// Initialize Leaflet map in user dashboard
function initDashboardMap() {
    const mapDiv = document.getElementById('dashboard-map');
    if (!mapDiv) return;

    // Centered on MG Road, Bengaluru
    mainMap = L.map('dashboard-map').setView([12.9716, 77.5946], 13);
    
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap'
    }).addTo(mainMap);

    // Fetch existing issues and add markers
    fetch(`${API_URL}/issues`)
        .then(res => res.json())
        .then(issues => {
            issues.forEach(issue => addIssueMarker(issue));
        });

    // Capture double click on map to report issue
    mainMap.on('dblclick', (e) => {
        const lat = e.latlng.lat;
        const lng = e.latlng.lng;
        
        // Autofill report inputs
        document.getElementById('issue-lat').value = lat.toFixed(6);
        document.getElementById('issue-lng').value = lng.toFixed(6);
        
        // Reverse geocoding address name from coordinates
        fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`)
            .then(res => res.json())
            .then(data => {
                const address = data.display_name || `Ward Coord: ${lat.toFixed(4)}, ${lng.toFixed(4)}`;
                document.getElementById('issue-location-name').value = address;
            })
            .catch(() => {
                document.getElementById('issue-location-name').value = `Ward Coordinates: ${lat.toFixed(4)}, ${lng.toFixed(4)}`;
            });

        switchDashboardTab('report');
        alert('Double-clicked location captured! Please fill out the rest of the report form.');
    });
}

// Add markers to the leaflet map
function addIssueMarker(issue) {
    if (activeMarkers[issue.id]) {
        mainMap.removeLayer(activeMarkers[issue.id]);
    }

    const color = getCategoryColor(issue.category);
    const marker = L.circleMarker([issue.latitude, issue.longitude], {
        radius: 10,
        fillColor: color,
        color: '#FFFFFF',
        weight: 2,
        opacity: 1,
        fillOpacity: 0.95
    }).addTo(mainMap);

    marker.bindPopup(`
        <div style="font-family:'Outfit', sans-serif;">
            <h4 style="font-weight:700; margin-bottom:4px;">${issue.title}</h4>
            <span style="font-size:0.75rem; background:rgba(0,0,0,0.05); padding:2px 6px; border-radius:4px; font-weight:600;">${issue.category}</span>
            <p style="font-size:0.8rem; color:#64748B; margin-top:8px;">${issue.locationName || 'Bengaluru'}</p>
            <button class="btn btn-primary" onclick="showIssueDetails(${issue.id})" style="padding:6px 12px; font-size:0.75rem; border-radius:8px; width:100%; margin-top:8px;">View Details & Auto-Plan</button>
        </div>
    `);

    activeMarkers[issue.id] = marker;
}

// Slide-down tab views
function switchDashboardTab(tabId) {
    document.querySelectorAll('.dashboard-content-area').forEach(v => v.classList.remove('active'));
    document.querySelectorAll('.nav-links a').forEach(a => a.classList.remove('active'));
    
    // Hide map section unless specifically requested
    const mapSection = document.getElementById('view-map');
    if (mapSection) mapSection.style.display = 'none';

    if (tabId === 'map') {
        if (mapSection) mapSection.style.display = 'block';
        document.getElementById('tab-btn-map').classList.add('active');
        setTimeout(() => {
            mainMap.invalidateSize();
        }, 200);
    } else {
        const view = document.getElementById(`view-${tabId}`);
        if (view) view.classList.add('active');
        const tabBtn = document.getElementById(`tab-btn-${tabId}`);
        if (tabBtn) tabBtn.classList.add('active');
    }
}

// Geolocation fetcher
function getCurrentLocation() {
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition((pos) => {
            const lat = pos.coords.latitude;
            const lng = pos.coords.longitude;
            document.getElementById('issue-lat').value = lat.toFixed(6);
            document.getElementById('issue-lng').value = lng.toFixed(6);
            
            fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`)
                .then(res => res.json())
                .then(data => {
                    document.getElementById('issue-location-name').value = data.display_name;
                })
                .catch(() => {
                    document.getElementById('issue-location-name').value = `Bengaluru Location: ${lat.toFixed(4)}, ${lng.toFixed(4)}`;
                });
        }, () => {
            alert('Could not retrieve geolocation. Please click/double click on the Map tab to pick your exact location.');
        });
    } else {
        alert('Geolocation is not supported by your browser.');
    }
}

// File uploading mock preview
function triggerImageUpload() {
    document.getElementById('issue-image-file').click();
}

let base64ImageString = null;
function previewImage(event) {
    const file = event.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            document.getElementById('upload-placeholder').style.display = 'none';
            const img = document.getElementById('upload-preview');
            img.src = e.target.result;
            img.style.display = 'block';
            base64ImageString = e.target.result;
        };
        reader.readAsDataURL(file);
    }
}

// Report submission (sends data to REST API)
function submitIssue(event) {
    event.preventDefault();
    const title = document.getElementById('issue-title').value;
    const category = document.getElementById('issue-category').value;
    const description = document.getElementById('issue-description').value;
    const locationName = document.getElementById('issue-location-name').value;
    const latitude = document.getElementById('issue-lat').value;
    const longitude = document.getElementById('issue-lng').value;

    const payload = {
        title,
        category,
        description,
        locationName,
        latitude,
        longitude,
        reportedById: currentUser.id,
        imageUrl: base64ImageString
    };

    fetch(`${API_URL}/issues`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    })
    .then(res => {
        if (!res.ok) throw new Error('Failed to submit issue');
        return res.json();
    })
    .then(issue => {
        // Show Receipt modal
        generateReceiptContent(issue);
        openModal('receipt-modal');
        
        // Reset form
        document.getElementById('report-issue-form').reset();
        document.getElementById('upload-preview').style.display = 'none';
        document.getElementById('upload-placeholder').style.display = 'block';
        base64ImageString = null;

        // Add points
        currentUser.points += 20;
        localStorage.setItem('currentUser', JSON.stringify(currentUser));
        document.getElementById('header-points').textContent = `${currentUser.points} XP`;

        // Refresh stats
        loadDashboardStats();
    })
    .catch(err => {
        alert(`Error reporting issue: ${err.message}`);
    });
}

// Receipt/Ticket content printer
function generateReceiptContent(issue) {
    const time = new Date(issue.createdAt).toLocaleString();
    const receiptHtml = `
        <div class="receipt-row"><strong>TICKET NO:</strong> <span>#FMC-${issue.id}</span></div>
        <div class="receipt-row"><strong>DATE/TIME:</strong> <span>${time}</span></div>
        <div class="receipt-row"><strong>CATEGORY:</strong> <span>${issue.category.toUpperCase()}</span></div>
        <div class="receipt-row"><strong>TITLE:</strong> <span>${issue.title}</span></div>
        <div class="receipt-row"><strong>REPORTER:</strong> <span>${issue.reportedBy.username}</span></div>
        <div class="receipt-row"><strong>STATUS:</strong> <span>${issue.status}</span></div>
        <div style="border-top:1.5px dashed var(--border-color); padding-top:10px; margin-top:10px; font-size:0.75rem; text-align:center; color:#555;">
            Thank you for helping to improve Bengaluru. You have been awarded +20 XP. Keep checking the live feed for AI Auto-responses.
        </div>
    `;
    document.getElementById('ticket-receipt-content').innerHTML = receiptHtml;
}

function printReceipt() {
    const content = document.getElementById('ticket-receipt-content').innerHTML;
    const win = window.open('', '', 'height=500,width=400');
    win.document.write('<html><head><title>FixMyCity Ticket Receipt</title>');
    win.document.write('<style>body{font-family:monospace; padding:30px; border:2px dashed #000;}</style></head><body>');
    win.document.write('<h2 style="text-align:center;">FixMyCity Bengaluru</h2>');
    win.document.write(content);
    win.document.write('</body></html>');
    win.document.close();
    win.print();
}

// Load statistics into dashboards using Chart.js
function loadDashboardStats() {
    fetch(`${API_URL}/issues`)
        .then(res => res.json())
        .then(issues => {
            const total = issues.length;
            const resolved = issues.filter(i => i.status === 'RESOLVED').length;
            const progress = issues.filter(i => i.status === 'IN_PROGRESS' || i.status === 'REPORTED').length;
            
            const totalSpan = document.getElementById('stats-total');
            const resSpan = document.getElementById('stats-resolved');
            const progSpan = document.getElementById('stats-progress');

            if (totalSpan) totalSpan.textContent = total;
            if (resSpan) resSpan.textContent = resolved;
            if (progSpan) progSpan.textContent = progress;

            // Group by category for chart
            const categories = { Pothole: 0, Traffic: 0, Accident: 0, Waste: 0, Streetlight: 0, Water: 0, Custom: 0 };
            issues.forEach(i => {
                if (categories[i.category] !== undefined) {
                    categories[i.category]++;
                } else {
                    categories['Custom']++;
                }
            });

            // Update Chart.js (Destroy previous if exists)
            if (categoryChart) categoryChart.destroy();
            if (statusChart) statusChart.destroy();

            const catCtx = document.getElementById('categoryChart');
            if (catCtx) {
                categoryChart = new Chart(catCtx, {
                    type: 'bar',
                    data: {
                        labels: Object.keys(categories),
                        datasets: [{
                            label: 'Issues Reported',
                            data: Object.values(categories),
                            backgroundColor: ['#EF4444', '#EC4899', '#8B5CF6', '#F59E0B', '#2563EB', '#10B981', '#64748B'],
                            borderRadius: 6
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: { legend: { display: false } },
                        scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } }
                    }
                });
            }

            const statCtx = document.getElementById('statusChart');
            if (statCtx) {
                statusChart = new Chart(statCtx, {
                    type: 'doughnut',
                    data: {
                        labels: ['Reported', 'In Progress', 'Resolved'],
                        datasets: [{
                            data: [
                                issues.filter(i => i.status === 'REPORTED').length,
                                issues.filter(i => i.status === 'IN_PROGRESS').length,
                                issues.filter(i => i.status === 'RESOLVED').length
                            ],
                            backgroundColor: ['#EF4444', '#F59E0B', '#10B981']
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: { legend: { position: 'bottom' } }
                    }
                });
            }

            // Load recent activities list
            const recentList = document.getElementById('recent-activity-list');
            if (recentList) {
                recentList.innerHTML = '';
                issues.slice(0, 5).forEach(i => {
                    const ago = getMinutesAgo(i.createdAt);
                    const div = document.createElement('div');
                    div.style.fontSize = '0.9rem';
                    div.innerHTML = `
                        <div style="display:flex; justify-content:space-between;">
                            <strong>${i.title}</strong>
                            <span style="color:var(--text-muted); font-size:0.75rem;">${ago}</span>
                        </div>
                        <div style="color:var(--text-muted); font-size:0.8rem;">Status: <span style="font-weight:600; color:${getCategoryColor(i.category)}">${i.status}</span> &bull; Verified by ${i.upvotes} citizens</div>
                    `;
                    recentList.appendChild(div);
                });
            }
        });
}

function getMinutesAgo(dateString) {
    const diff = new Date() - new Date(dateString);
    const mins = Math.floor(diff / 1000 / 60);
    if (mins < 1) return 'Just now';
    if (mins === 1) return '1m ago';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours === 1) return '1h ago';
    if (hours < 24) return `${hours}h ago`;
    return new Date(dateString).toLocaleDateString();
}

// Load activity feed (Live Feed Tab)
function loadActivityFeed() {
    const feed = document.getElementById('feed-container');
    if (!feed) return;

    fetch(`${API_URL}/issues`)
        .then(res => res.json())
        .then(issues => {
            feed.innerHTML = '';
            if (issues.length === 0) {
                feed.innerHTML = '<p style="text-align:center; color:var(--text-muted);">No reports registered yet in Bengaluru.</p>';
                return;
            }
            issues.forEach(issue => {
                const card = document.createElement('div');
                card.className = 'activity-card';
                card.innerHTML = `
                    <div class="activity-header">
                        <div>
                            <span class="issue-badge badge-${issue.status.toLowerCase().replace('_', '')}">${issue.status}</span>
                            <h3 style="font-weight:700; font-size:1.15rem; margin-top:5px;">${issue.title}</h3>
                        </div>
                        <span style="font-size:0.8rem; font-weight:600; color:${getCategoryColor(issue.category)}">${issue.category}</span>
                    </div>
                    <p style="font-size:0.9rem; line-height:1.5; color:#555; margin-bottom:15px;">${issue.description}</p>
                    <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.8rem; color:var(--text-muted);">
                        <span><i class="fa-solid fa-location-dot"></i> ${issue.locationName || 'Bengaluru'}</span>
                        <div style="display:flex; gap:15px; font-weight:600;">
                            <span><i class="fa-solid fa-thumbs-up" style="color:var(--success)"></i> ${issue.upvotes} Upvotes</span>
                            <span>Reported by: ${issue.reportedBy.username}</span>
                        </div>
                    </div>
                `;
                feed.appendChild(card);
            });
        });
}

// Load rankings leaderboard (Rankings Tab)
function loadLeaderboard() {
    const board = document.getElementById('leaderboard-container');
    if (!board) return;

    fetch(`${API_URL}/auth/leaderboard`)
        .then(res => res.json())
        .then(users => {
            board.innerHTML = '';
            if (users.length === 0) {
                board.innerHTML = '<p style="text-align:center; padding:30px; color:var(--text-muted);">No user ranking logs available.</p>';
                return;
            }
            users.forEach((user, index) => {
                const rank = index + 1;
                const row = document.createElement('div');
                row.className = 'leaderboard-item';
                row.innerHTML = `
                    <div class="leaderboard-rank rank-${rank}">${rank}</div>
                    <div class="user-avatar" style="width:36px; height:36px; font-size:0.85rem; font-weight:700; background-color:${rank === 1 ? '#F59E0B' : 'var(--blue-accent)'}">${user.username.charAt(0).toUpperCase()}</div>
                    <div class="leaderboard-details">
                        <h4 style="font-weight:600; font-size:0.95rem;">${user.username}</h4>
                        <span style="font-size:0.75rem; color:var(--text-muted);">${user.role === 'OFFICIAL' ? 'BBMP Official' : 'Citizen'}</span>
                    </div>
                    <div class="leaderboard-points">${user.points} XP</div>
                `;
                board.appendChild(row);
            });
        });
}

// Sliding Detail Drawer Panel Operations
function showIssueDetails(id) {
    fetch(`${API_URL}/issues/${id}`)
        .then(res => res.json())
        .then(issue => {
            selectedIssue = issue;
            document.getElementById('panel-issue-title').textContent = issue.title;
            document.getElementById('panel-issue-desc').textContent = issue.description;
            document.getElementById('panel-issue-loc').innerHTML = `<i class="fa-solid fa-location-dot"></i> ${issue.locationName || 'Bengaluru'}`;
            document.getElementById('panel-upvote-count').textContent = issue.upvotes;
            document.getElementById('panel-reported-by').textContent = `By: ${issue.reportedBy.username}`;
            
            const badge = document.getElementById('panel-badge');
            badge.textContent = issue.status;
            badge.className = `issue-badge badge-${issue.status.toLowerCase().replace('_', '')}`;
            
            const img = document.getElementById('panel-issue-img');
            if (issue.imageUrl) {
                img.src = issue.imageUrl;
                img.style.display = 'block';
            } else {
                img.style.display = 'none';
            }

            // Check if official is viewing (enable mark as resolved)
            const officialBox = document.getElementById('panel-official-actions');
            if (officialBox) {
                if (currentUser.role === 'OFFICIAL' || currentUser.role === 'ADMIN') {
                    officialBox.style.display = 'block';
                } else {
                    officialBox.style.display = 'none';
                }
            }

            // Load comments/AI plans
            loadComments(issue.id);

            // Slide the panel in
            document.getElementById('detail-panel').classList.add('active');
        });
}

function closeSlidingPanel() {
    document.getElementById('detail-panel').classList.remove('active');
    selectedIssue = null;
}

// Upvote issue (validation)
function upvoteSelectedIssue() {
    if (!selectedIssue) return;
    
    fetch(`${API_URL}/issues/${selectedIssue.id}/upvote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUser.id })
    })
    .then(res => res.json())
    .then(updated => {
        selectedIssue = updated;
        document.getElementById('panel-upvote-count').textContent = updated.upvotes;
        // Update user XP
        currentUser.points += 5;
        localStorage.setItem('currentUser', JSON.stringify(currentUser));
        document.getElementById('header-points').textContent = `${currentUser.points} XP`;
        loadDashboardStats();
    })
    .catch(() => {
        alert('You have already upvoted/validated this issue or system error occurred.');
    });
}

// Mark issue resolved (Officials & Admins only)
function resolveSelectedIssue() {
    if (!selectedIssue) return;

    fetch(`${API_URL}/issues/${selectedIssue.id}/resolve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ officialId: currentUser.id })
    })
    .then(res => res.json())
    .then(updated => {
        selectedIssue = updated;
        document.getElementById('panel-badge').textContent = updated.status;
        document.getElementById('panel-badge').className = `issue-badge badge-resolved`;
        alert('Ticket successfully marked as RESOLVED. Notification dispatched.');
        loadDashboardStats();
        loadActivityFeed();
    });
}

// Comments & AI Plan Loading
function loadComments(issueId) {
    const list = document.getElementById('panel-comments-list');
    if (!list) return;

    fetch(`${API_URL}/issues/${issueId}/comments`)
        .then(res => res.json())
        .then(comments => {
            list.innerHTML = '';
            if (comments.length === 0) {
                list.innerHTML = '<p style="font-size:0.8rem; color:var(--text-muted); text-align:center;">No updates logged yet. Wait 2 minutes for AI Auto-Assessment.</p>';
                return;
            }
            comments.forEach(c => {
                const bubble = document.createElement('div');
                bubble.className = `comment-bubble ${c.isAiResponse ? 'ai-response' : ''}`;
                
                const authorText = c.isAiResponse ? '🤖 Gemini AI Assistant' : (c.author ? c.author.username : 'Anonymous');
                const time = new Date(c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                
                bubble.innerHTML = `
                    <div class="comment-meta">
                        <span>${authorText}</span>
                        <span>${time}</span>
                    </div>
                    <div style="white-space: pre-wrap;">${c.message}</div>
                `;
                list.appendChild(bubble);
            });
            list.scrollTop = list.scrollHeight;
        });
}

function submitComment(event) {
    event.preventDefault();
    const input = document.getElementById('comment-text');
    const msg = input.value;
    if (!msg || !selectedIssue) return;

    fetch(`${API_URL}/issues/${selectedIssue.id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            message: msg,
            authorId: currentUser.id
        })
    })
    .then(res => res.json())
    .then(comment => {
        input.value = '';
        loadComments(selectedIssue.id);
    });
}

// WebSockets implementation (SockJS and STOMP client)
function connectWebSockets() {
    currentSocket = new SockJS('/ws-fixmycity');
    stompClient = Stomp.over(currentSocket);
    stompClient.debug = null; // Disable debug logging to keep console clean

    stompClient.connect({}, () => {
        console.log('[WebSocket] Connected to SockJS broker.');
        
        // Subscribe to public issue reporting topic
        stompClient.subscribe('/topic/issues', (msg) => {
            const data = JSON.parse(msg.body);
            console.log('[WebSocket] Issue update event: ', data);
            
            if (data.type === 'NEW_ISSUE') {
                // Add marker to map
                addIssueMarker(data);
                // Reload lists & stats
                loadDashboardStats();
                loadActivityFeed();
                
                // If map is open, notify user
                const mapSection = document.getElementById('view-map');
                if (mapSection && mapSection.style.display === 'block') {
                    showBannerNotification(`New ${data.category} reported at ${data.locationName.split(',')[0]}!`);
                }
            } else if (data.type === 'ISSUE_UPVOTED' || data.type === 'ISSUE_RESOLVED') {
                loadDashboardStats();
                loadActivityFeed();
                loadLeaderboard();
                if (selectedIssue && selectedIssue.id === data.id) {
                    showIssueDetails(data.id); // Reload active details panel
                }
            } else if (data.type === 'ISSUE_DELETED') {
                if (activeMarkers[data.id]) {
                    mainMap.removeLayer(activeMarkers[data.id]);
                    delete activeMarkers[data.id];
                }
                loadDashboardStats();
                loadActivityFeed();
                if (selectedIssue && selectedIssue.id === data.id) {
                    closeSlidingPanel();
                }
            }
        });

        // Ping messaging keepalive
        setInterval(() => {
            if (stompClient.connected) {
                stompClient.send("/app/ping", {}, JSON.stringify({ client: currentUser.username }));
            }
        }, 30000);
    }, (error) => {
        console.error('[WebSocket] Connection failed. Retrying in 5 seconds...', error);
        setTimeout(connectWebSockets, 5000);
    });
}

function showBannerNotification(text) {
    const banner = document.createElement('div');
    banner.style.position = 'fixed';
    banner.style.bottom = '100px';
    banner.style.left = '50%';
    banner.style.transform = 'translateX(-50%)';
    banner.style.backgroundColor = 'var(--dark-blue-deep)';
    banner.style.color = 'var(--white)';
    banner.style.padding = '12px 24px';
    banner.style.borderRadius = '30px';
    banner.style.boxShadow = 'var(--shadow-lg)';
    banner.style.zIndex = '9999';
    banner.style.fontWeight = '600';
    banner.style.fontSize = '0.9rem';
    banner.style.border = '1px solid rgba(0, 235, 255, 0.3)';
    banner.innerHTML = `<i class="fa-solid fa-bell" style="color:var(--cyan-accent); margin-right:8px;"></i> ${text}`;
    
    document.body.appendChild(banner);
    setTimeout(() => {
        banner.remove();
    }, 4000);
}

// -------------------------------------------------------------
// 3. ADMIN DASHBOARD LOGIC
// -------------------------------------------------------------
function initAdmin() {
    if (!currentUser || currentUser.role !== 'ADMIN') {
        window.location.href = 'index.html';
        return;
    }
    
    loadAdminStats();
    loadAdminUsers();
    loadAdminTickets();
    loadAdminAiLogs();
}

function switchAdminTab(tabId) {
    document.querySelectorAll('.admin-content-area').forEach(v => v.classList.remove('active'));
    document.querySelectorAll('.nav-links a').forEach(a => a.classList.remove('active'));
    
    document.getElementById(`admin-view-${tabId}`).classList.add('active');
    document.getElementById(`admin-tab-btn-${tabId}`).classList.add('active');
    
    if (tabId === 'overview') loadAdminStats();
    if (tabId === 'users') loadAdminUsers();
    if (tabId === 'tickets') loadAdminTickets();
    if (tabId === 'ai') loadAdminAiLogs();
}

function loadAdminStats() {
    fetch(`${API_URL}/issues`)
        .then(res => res.json())
        .then(issues => {
            document.getElementById('admin-total-tickets').textContent = issues.length;
            document.getElementById('admin-resolved-tickets').textContent = issues.filter(i => i.status === 'RESOLVED').length;
            document.getElementById('admin-pending-tickets').textContent = issues.filter(i => i.status === 'REPORTED').length;
            
            // Critical unresolved tickets older than 2 minutes
            const critBox = document.getElementById('admin-critical-tickets');
            if (critBox) {
                critBox.innerHTML = '';
                const now = new Date();
                const criticals = issues.filter(i => {
                    const elapsed = (now - new Date(i.createdAt)) / 1000 / 60;
                    return i.status === 'REPORTED' && elapsed > 2;
                });
                
                if (criticals.length === 0) {
                    critBox.innerHTML = '<p style="font-size:0.85rem; color:var(--success);"><i class="fa-solid fa-circle-check"></i> All tickets are processed or resolved.</p>';
                } else {
                    criticals.forEach(c => {
                        const div = document.createElement('div');
                        div.style.padding = '12px';
                        div.style.background = 'rgba(239, 68, 68, 0.05)';
                        div.style.borderLeft = '4px solid var(--danger)';
                        div.style.borderRadius = '8px';
                        div.style.fontSize = '0.85rem';
                        div.innerHTML = `
                            <strong>#FMC-${c.id}: ${c.title}</strong> (${c.category})<br>
                            <span style="color:var(--text-muted); font-size:0.75rem;">Created: ${new Date(c.createdAt).toLocaleTimeString()}</span>
                        `;
                        critBox.appendChild(div);
                    });
                }
            }

            // AI responses count
            let count = 0;
            const promises = issues.map(i => 
                fetch(`${API_URL}/issues/${i.id}/comments`)
                    .then(res => res.json())
                    .then(comments => {
                        if (comments.some(c => c.isAiResponse)) count++;
                    })
            );

            Promise.all(promises).then(() => {
                const aiTicketSpan = document.getElementById('admin-ai-tickets');
                if (aiTicketSpan) aiTicketSpan.textContent = count;
            });
        });
}

function loadAdminUsers() {
    const table = document.getElementById('admin-users-table-body');
    if (!table) return;

    fetch(`${API_URL}/auth/users`)
        .then(res => res.json())
        .then(users => {
            table.innerHTML = '';
            users.forEach(u => {
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td>${u.id}</td>
                    <td><strong>${u.username}</strong></td>
                    <td>${u.email}</td>
                    <td><span style="font-weight:600; color:var(--blue-accent);">${u.role}</span></td>
                    <td>${u.points} XP</td>
                    <td>${new Date(u.createdAt).toLocaleDateString()}</td>
                    <td>
                        <button class="btn btn-outline" onclick="deleteUser(${u.id})" style="padding:6px 12px; font-size:0.8rem; border-color:var(--danger); color:var(--danger); background:none;"><i class="fa-solid fa-trash"></i> Delete</button>
                    </td>
                `;
                table.appendChild(row);
            });
        });
}

function openAddUserModal() {
    openModal('add-user-modal');
}

function handleAddUser(event) {
    event.preventDefault();
    const username = document.getElementById('admin-new-username').value;
    const email = document.getElementById('admin-new-email').value;
    const password = document.getElementById('admin-new-password').value;
    const role = document.getElementById('admin-new-role').value;

    fetch(`${API_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, password, role })
    })
    .then(res => {
        if (!res.ok) return res.json().then(e => { throw new Error(e.message) });
        return res.json();
    })
    .then(() => {
        alert('User created successfully.');
        closeModal('add-user-modal');
        document.getElementById('admin-add-user-form').reset();
        loadAdminUsers();
    })
    .catch(err => {
        alert(`Error adding user: ${err.message}`);
    });
}

function deleteUser(id) {
    if (!confirm('Are you sure you want to delete this user?')) return;

    fetch(`${API_URL}/auth/users/${id}`, { method: 'DELETE' })
        .then(() => {
            alert('User account deleted.');
            loadAdminUsers();
        });
}

function loadAdminTickets() {
    const table = document.getElementById('admin-tickets-table-body');
    if (!table) return;

    fetch(`${API_URL}/issues`)
        .then(res => res.json())
        .then(issues => {
            table.innerHTML = '';
            issues.forEach(i => {
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td>${i.id}</td>
                    <td><span style="font-weight:600; color:${getCategoryColor(i.category)}">${i.category}</span></td>
                    <td><strong>${i.title}</strong></td>
                    <td>${i.locationName ? i.locationName.split(',')[0] : 'Bengaluru'}</td>
                    <td><span class="issue-badge badge-${i.status.toLowerCase().replace('_', '')}">${i.status}</span></td>
                    <td>${i.upvotes}</td>
                    <td>
                        <div style="display:flex; gap:8px;">
                            ${i.status !== 'RESOLVED' ? `<button class="btn btn-primary" onclick="resolveTicket(${i.id})" style="padding:6px 12px; font-size:0.75rem; background:var(--success); border:none;"><i class="fa-solid fa-check"></i> Resolve</button>` : ''}
                            <button class="btn btn-outline" onclick="deleteTicket(${i.id})" style="padding:6px 12px; font-size:0.75rem; border-color:var(--danger); color:var(--danger); background:none;"><i class="fa-solid fa-trash"></i> Delete</button>
                        </div>
                    </td>
                `;
                table.appendChild(row);
            });
        });
}

function resolveTicket(id) {
    fetch(`${API_URL}/issues/${id}/resolve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ officialId: currentUser.id })
    })
    .then(res => res.json())
    .then(() => {
        alert('Ticket Resolved.');
        loadAdminTickets();
    });
}

function deleteTicket(id) {
    if (!confirm('Are you sure you want to delete this issue?')) return;

    fetch(`${API_URL}/issues/${id}`, { method: 'DELETE' })
        .then(() => {
            alert('Issue deleted from system.');
            loadAdminTickets();
        });
}

// Load AI assessments list (Gemini logs Tab)
function loadAdminAiLogs() {
    const list = document.getElementById('admin-ai-logs-list');
    if (!list) return;

    fetch(`${API_URL}/issues`)
        .then(res => res.json())
        .then(issues => {
            list.innerHTML = '';
            let aiFound = false;

            const promises = issues.map(i => 
                fetch(`${API_URL}/issues/${i.id}/comments`)
                    .then(res => res.json())
                    .then(comments => {
                        comments.filter(c => c.isAiResponse).forEach(aiComm => {
                            aiFound = true;
                            const logCard = document.createElement('div');
                            logCard.style.padding = '20px';
                            logCard.style.border = '1px solid rgba(0, 235, 255, 0.2)';
                            logCard.style.borderRadius = '12px';
                            logCard.style.marginBottom = '15px';
                            logCard.style.background = 'rgba(0, 235, 255, 0.02)';
                            logCard.style.borderLeft = '4px solid var(--cyan-accent)';
                            
                            logCard.innerHTML = `
                                <div style="display:flex; justify-content:space-between; margin-bottom:10px; font-size:0.8rem; font-weight:600; color:var(--text-muted);">
                                    <span>TICKET: #FMC-${i.id} - ${i.title}</span>
                                    <span>Generated: ${new Date(aiComm.createdAt).toLocaleString()}</span>
                                </div>
                                <div style="white-space: pre-wrap; font-size:0.9rem; line-height:1.5;">${aiComm.message}</div>
                            `;
                            list.appendChild(logCard);
                        });
                    })
            );

            Promise.all(promises).then(() => {
                if (!aiFound) {
                    list.innerHTML = '<p style="text-align:center; color:var(--text-muted);">No Gemini AI assessment logs generated yet.</p>';
                }
            });
        });
}
