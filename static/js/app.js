// Global application state
const state = {
    fighters: [],
    selectedFighterA: null,
    selectedFighterB: null,
    db: {
        searchQuery: '',
        sortBy: 'name',
        sortDesc: false,
        currentPage: 1,
        pageSize: 15,
        filteredFighters: []
    },
    uploadedFile: null
};

// DOM Elements
const elements = {
    // Navigation
    navItems: document.querySelectorAll('.nav-menu .nav-item'),
    tabContents: document.querySelectorAll('.tab-content'),
    pageTitle: document.getElementById('page-title'),
    pageSubtitle: document.getElementById('page-subtitle'),
    badgeFighterCount: document.getElementById('badge-fighter-count'),
    sidebarTotalFights: document.getElementById('sidebar-total-fights'),
    
    // Predictor
    searchA: document.getElementById('fighter-a-search'),
    searchB: document.getElementById('fighter-b-search'),
    dropdownA: document.getElementById('fighter-a-dropdown'),
    dropdownB: document.getElementById('fighter-b-dropdown'),
    detailsA: document.getElementById('fighter-a-details'),
    detailsB: document.getElementById('fighter-b-details'),
    predictBtn: document.getElementById('predict-btn'),
    clearBtn: document.getElementById('clear-btn'),
    
    // Results
    resultsCard: document.getElementById('prediction-result'),
    winnerNameText: document.getElementById('winner-name-text'),
    winnerPercentageBadge: document.getElementById('winner-percentage-badge'),
    probLabelA: document.getElementById('prob-label-a'),
    probLabelB: document.getElementById('prob-label-b'),
    probBarRed: document.getElementById('prob-bar-red'),
    probBarBlue: document.getElementById('prob-bar-blue'),
    comparisonStatsList: document.getElementById('comparison-stats-list'),
    
    // Database Table
    dbSearch: document.getElementById('db-search'),
    dbTableBody: document.getElementById('db-table-body'),
    dbCountShowing: document.getElementById('db-count-showing'),
    dbCountTotal: document.getElementById('db-count-total'),
    btnPrevPage: document.getElementById('btn-prev-page'),
    btnNextPage: document.getElementById('btn-next-page'),
    paginationInfoText: document.getElementById('pagination-info-text'),
    tableHeaders: document.querySelectorAll('.fighter-table th.sortable'),
    
    // Training/Retraining
    uploadZone: document.getElementById('upload-zone'),
    csvFileInput: document.getElementById('csv-file-input'),
    uploadProgressContainer: document.getElementById('upload-progress-container'),
    uploadedFileName: document.getElementById('uploaded-file-name'),
    btnRemoveFile: document.getElementById('btn-remove-file'),
    btnSubmitCsv: document.getElementById('btn-submit-csv'),
    manualFightForm: document.getElementById('manual-fight-form'),
    consoleLogBox: document.getElementById('console-log-box'),
    consoleStatusText: document.getElementById('console-status-text'),
    btnClearConsole: document.getElementById('btn-clear-console'),
    
    // Toast Notification
    toast: document.getElementById('toast'),
    toastIcon: document.getElementById('toast-icon'),
    toastMessage: document.getElementById('toast-message')
};

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
    fetchFighters();
    setupNavigation();
    setupAutocomplete();
    setupDatabase();
    setupRetraining();
    setupForms();
});

// Fetch all fighters from Flask Backend API
async function fetchFighters() {
    try {
        logToConsole('Fetching fighters database from server...', 'cmd');
        const response = await fetch('/api/fighters');
        if (!response.ok) throw new Error('Failed to load fighters');
        
        state.fighters = await response.json();
        
        // Update stats
        elements.badgeFighterCount.textContent = state.fighters.length.toLocaleString();
        elements.dbCountTotal.textContent = state.fighters.length.toLocaleString();
        
        // Update sidebar model info
        elements.sidebarTotalFights.textContent = `${state.fighters.length.toLocaleString()} profiles loaded`;
        
        logToConsole(`Loaded ${state.fighters.length} unique fighter profiles successfully.`, 'success');
        
        // Reset DB list and render
        state.db.filteredFighters = [...state.fighters];
        renderDatabaseTable();
        
    } catch (err) {
        showToast('Error loading fighters. Please refresh the page.', 'error');
        logToConsole(`ERROR: ${err.message}`, 'error');
    }
}

// Toast Notifications
function showToast(message, type = 'info') {
    elements.toast.className = `toast toast-${type}`;
    elements.toastMessage.textContent = message;
    
    // Set appropriate icon
    if (type === 'success') {
        elements.toastIcon.setAttribute('data-lucide', 'check-circle');
    } else if (type === 'error') {
        elements.toastIcon.setAttribute('data-lucide', 'alert-triangle');
    } else {
        elements.toastIcon.setAttribute('data-lucide', 'info');
    }
    lucide.createIcons({attrs: {'data-lucide': true}});
    
    elements.toast.classList.remove('hidden');
    
    setTimeout(() => {
        elements.toast.classList.add('hidden');
    }, 4000);
}

// Navigation / Tabs Controller
function setupNavigation() {
    elements.navItems.forEach(item => {
        item.addEventListener('click', () => {
            const targetTab = item.getAttribute('data-tab');
            
            // Update active menu item
            elements.navItems.forEach(i => i.classList.remove('active'));
            item.classList.add('active');
            
            // Show corresponding tab section
            elements.tabContents.forEach(content => {
                content.classList.remove('active');
                if (content.id === `tab-${targetTab}`) {
                    content.classList.add('active');
                }
            });
            
            // Update header text based on page tab
            if (targetTab === 'predictor') {
                elements.pageTitle.textContent = 'Fight Predictor';
                elements.pageSubtitle.textContent = 'Select two fighters to compute matchup outcome probabilities';
            } else if (targetTab === 'database') {
                elements.pageTitle.textContent = 'Fighter Database';
                elements.pageSubtitle.textContent = 'Explore career stats, record metrics, and history indicators';
            } else if (targetTab === 'training') {
                elements.pageTitle.textContent = 'Model Training';
                elements.pageSubtitle.textContent = 'Retrain the model on recent fight results and upload updates';
            }
        });
    });
}

// System Console logger
function logToConsole(message, type = 'system') {
    const timestamp = new Date().toLocaleTimeString();
    const line = document.createElement('p');
    line.className = `console-line ${type}`;
    
    if (type === 'cmd') {
        line.innerHTML = `<span class="console-prompt">&gt;</span> [${timestamp}] ${message}`;
    } else if (type === 'success') {
        line.innerHTML = `<span class="console-success">[OK]</span> [${timestamp}] ${message}`;
    } else if (type === 'error') {
        line.innerHTML = `<span class="console-error">[ERROR]</span> [${timestamp}] ${message}`;
    } else {
        line.innerHTML = `[${timestamp}] ${message}`;
    }
    
    elements.consoleLogBox.appendChild(line);
    elements.consoleLogBox.scrollTop = elements.consoleLogBox.scrollHeight;
    
    // Update status text
    if (type === 'cmd') {
        elements.consoleStatusText.textContent = 'Processing...';
        elements.consoleStatusText.className = 'console-status processing';
    } else if (type === 'error') {
        elements.consoleStatusText.textContent = 'Execution Failed';
        elements.consoleStatusText.className = 'console-status failed';
    } else {
        elements.consoleStatusText.textContent = 'Idle';
        elements.consoleStatusText.className = 'console-status';
    }
}

elements.btnClearConsole.addEventListener('click', () => {
    elements.consoleLogBox.innerHTML = '';
    logToConsole('Console cleared.', 'system');
});

// Autocomplete Logic for Fighter A / B Selection
function setupAutocomplete() {
    // Fighter A Autocomplete
    elements.searchA.addEventListener('input', (e) => handleAutocompleteInput(e, 'A'));
    elements.searchA.addEventListener('focus', (e) => handleAutocompleteInput(e, 'A'));
    
    // Fighter B Autocomplete
    elements.searchB.addEventListener('input', (e) => handleAutocompleteInput(e, 'B'));
    elements.searchB.addEventListener('focus', (e) => handleAutocompleteInput(e, 'B'));
    
    // Hide dropdowns when clicking outside
    document.addEventListener('click', (e) => {
        if (!elements.searchA.contains(e.target) && !elements.dropdownA.contains(e.target)) {
            elements.dropdownA.classList.add('hidden');
        }
        if (!elements.searchB.contains(e.target) && !elements.dropdownB.contains(e.target)) {
            elements.dropdownB.classList.add('hidden');
        }
    });

    // Prediction trigger
    elements.predictBtn.addEventListener('click', executePrediction);
    
    // Reset trigger
    elements.clearBtn.addEventListener('click', resetPredictor);
}

function handleAutocompleteInput(e, corner) {
    const input = e.target;
    const val = input.value.trim().toLowerCase();
    const dropdown = corner === 'A' ? elements.dropdownA : elements.dropdownB;
    
    if (val.length < 2) {
        dropdown.classList.add('hidden');
        return;
    }
    
    // Filter matching fighters, excluding already selected fighter in the opposite corner
    const oppositeSelected = corner === 'A' ? state.selectedFighterB : state.selectedFighterA;
    const matches = state.fighters.filter(f => {
        const isMatch = f.name.toLowerCase().includes(val);
        const isOpposite = oppositeSelected && oppositeSelected.name === f.name;
        return isMatch && !isOpposite;
    }).slice(0, 8); // limit to 8 results
    
    if (matches.length === 0) {
        dropdown.innerHTML = '<div class="autocomplete-item text-muted">No fighters found</div>';
        dropdown.classList.remove('hidden');
        return;
    }
    
    dropdown.innerHTML = '';
    matches.forEach(fighter => {
        const item = document.createElement('div');
        item.className = 'autocomplete-item';
        
        const winPercentText = fighter.win_pct !== null ? `${Math.round(fighter.win_pct * 100)}% Win` : 'No history';
        const fightsCountText = `${fighter.prior_fights + 1} fight${fighter.prior_fights === 0 ? '' : 's'}`;
        
        item.innerHTML = `
            <span>${fighter.name}</span>
            <span class="fighter-subtext">${fightsCountText} (${winPercentText})</span>
        `;
        
        item.addEventListener('click', () => {
            selectFighter(fighter, corner);
            dropdown.classList.add('hidden');
        });
        dropdown.appendChild(item);
    });
    
    dropdown.classList.remove('hidden');
}

// Select a fighter and display their statistics
function selectFighter(fighter, corner) {
    if (corner === 'A') {
        state.selectedFighterA = fighter;
        elements.searchA.value = fighter.name;
        renderFighterDetails(fighter, elements.detailsA, 'red');
    } else {
        state.selectedFighterB = fighter;
        elements.searchB.value = fighter.name;
        renderFighterDetails(fighter, elements.detailsB, 'blue');
    }
    
    // Enable Predict button if both selected
    if (state.selectedFighterA && state.selectedFighterB) {
        elements.predictBtn.removeAttribute('disabled');
        elements.clearBtn.classList.remove('hidden');
    }
}

// Render fighter details inside details container card
function renderFighterDetails(fighter, container, cornerColor) {
    container.classList.remove('empty');
    
    const formattedRecord = fighter.prior_fights > 0 
        ? `${fighter.prior_wins} Wins - ${fighter.prior_fights - fighter.prior_wins} Losses` 
        : 'Debut Fight (0-0)';
        
    const cleanAge = fighter.age !== null ? `${fighter.age.toFixed(1)} yrs` : 'Estimated';
    const cleanLayoff = fighter.layoff_days !== null ? `${fighter.layoff_days} days` : 'Estimated';
    const cleanWinPct = fighter.win_pct !== null ? `${(fighter.win_pct * 100).toFixed(1)}%` : 'Estimated';
    const cleanFinish = fighter.finish_rate !== null ? `${(fighter.finish_rate * 100).toFixed(1)}%` : 'Estimated';
    const cleanDecision = fighter.decision_rate !== null ? `${(fighter.decision_rate * 100).toFixed(1)}%` : 'Estimated';
    
    // Check if any fields were imputed
    const hasImputed = fighter.age === null || fighter.layoff_days === null || fighter.win_pct === null;

    container.innerHTML = `
        <div class="fighter-profile">
            <div class="fighter-profile-header">
                <span class="fighter-name-display">${fighter.name}</span>
                <span class="fighter-record-display">${formattedRecord}</span>
            </div>
            
            <div class="fighter-stat-grid">
                <div class="detail-stat-box">
                    <div class="detail-stat-label">Age</div>
                    <div class="detail-stat-value ${fighter.age === null ? 'estimated' : ''}">${cleanAge}</div>
                </div>
                <div class="detail-stat-box">
                    <div class="detail-stat-label">Layoff Period</div>
                    <div class="detail-stat-value ${fighter.layoff_days === null ? 'estimated' : ''}">${cleanLayoff}</div>
                </div>
                <div class="detail-stat-box">
                    <div class="detail-stat-label">Prior Win %</div>
                    <div class="detail-stat-value ${fighter.win_pct === null ? 'estimated' : ''}">${cleanWinPct}</div>
                </div>
                <div class="detail-stat-box">
                    <div class="detail-stat-label">Finish Rate</div>
                    <div class="detail-stat-value ${fighter.finish_rate === null ? 'estimated' : ''}">${cleanFinish}</div>
                </div>
                <div class="detail-stat-box full-width">
                    <div class="detail-stat-label">Decision Win Rate</div>
                    <div class="detail-stat-value ${fighter.decision_rate === null ? 'estimated' : ''}">${cleanDecision}</div>
                </div>
            </div>
            
            ${hasImputed ? `
                <div class="imputed-flag-info">
                    <i data-lucide="help-circle"></i>
                    <span>Some missing career stats estimated using averages.</span>
                </div>
            ` : ''}
        </div>
    `;
    
    if (hasImputed) {
        lucide.createIcons({attrs: {'data-lucide': true}});
    }
}

// Reset predictor search panel
function resetPredictor() {
    state.selectedFighterA = null;
    state.selectedFighterB = null;
    
    elements.searchA.value = '';
    elements.searchB.value = '';
    
    elements.detailsA.className = 'fighter-details-container empty';
    elements.detailsA.innerHTML = `
        <div class="empty-state">
            <i data-lucide="user" class="empty-icon"></i>
            <p>Search & select Red Corner Fighter</p>
        </div>
    `;
    
    elements.detailsB.className = 'fighter-details-container empty';
    elements.detailsB.innerHTML = `
        <div class="empty-state">
            <i data-lucide="user" class="empty-icon"></i>
            <p>Search & select Blue Corner Fighter</p>
        </div>
    `;
    
    elements.predictBtn.setAttribute('disabled', 'true');
    elements.clearBtn.classList.add('hidden');
    elements.resultsCard.classList.add('hidden');
    
    lucide.createIcons({attrs: {'data-lucide': true}});
}

// Execute Prediction Call via Flask API
async function executePrediction() {
    if (!state.selectedFighterA || !state.selectedFighterB) return;
    
    elements.predictBtn.setAttribute('disabled', 'true');
    elements.predictBtn.innerHTML = '<span>PREDICTING...</span> <div class="spinner-small"></div>';
    
    try {
        const response = await fetch('/api/predict', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                fighter_a: state.selectedFighterA.name,
                fighter_b: state.selectedFighterB.name
            })
        });
        
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Prediction failed');
        
        renderPredictionResults(data);
        showToast('Matchup prediction completed!', 'success');
        
    } catch (err) {
        showToast(err.message, 'error');
        logToConsole(`PREDICTION ERROR: ${err.message}`, 'error');
    } finally {
        elements.predictBtn.removeAttribute('disabled');
        elements.predictBtn.innerHTML = '<span>PREDICT FIGHT</span> <i data-lucide="sparkles"></i>';
        lucide.createIcons({attrs: {'data-lucide': true}});
    }
}

// Render Prediction Outcome Dashboard
function renderPredictionResults(data) {
    const fighterA = state.selectedFighterA.name;
    const fighterB = state.selectedFighterB.name;
    const winner = data.predicted_winner;
    const probA = data[fighterA];
    const probB = data[fighterB];
    const statsA = data.fighter_a_stats;
    const statsB = data.fighter_b_stats;
    
    // Set predicted winner badge info
    elements.winnerNameText.textContent = winner;
    const winnerProb = winner === fighterA ? probA : probB;
    elements.winnerPercentageBadge.textContent = `${Math.round(winnerProb * 100)}% Win Probability`;
    
    // Win probabilities split bar
    elements.probLabelA.textContent = `${fighterA}: ${Math.round(probA * 100)}%`;
    elements.probLabelB.textContent = `${fighterB}: ${Math.round(probB * 100)}%`;
    elements.probBarRed.style.width = `${probA * 100}%`;
    elements.probBarBlue.style.width = `${probB * 100}%`;
    
    // Detailed metrics comparisons list
    elements.comparisonStatsList.innerHTML = '';
    
    // Metrics layout list
    const metrics = [
        { key: 'age', label: 'Age (Years)', format: (v) => v !== null ? v.toFixed(1) : 'Estimated', lowerIsBetter: true },
        { key: 'win_pct', label: 'Win Percentage', format: (v) => v !== null ? `${(v * 100).toFixed(0)}%` : 'Estimated', lowerIsBetter: false },
        { key: 'finish_rate', label: 'Finish Rate', format: (v) => v !== null ? `${(v * 100).toFixed(0)}%` : 'Estimated', lowerIsBetter: false },
        { key: 'decision_rate', label: 'Decision Win Rate', format: (v) => v !== null ? `${(v * 100).toFixed(0)}%` : 'Estimated', lowerIsBetter: false },
        { key: 'layoff_days', label: 'Layoff (Days)', format: (v) => v !== null ? `${v}d` : 'Estimated', lowerIsBetter: true },
    ];
    
    metrics.forEach(metric => {
        // Values loaded, defaulting to medians if null for comparisons
        const rawA = statsA[metric.key];
        const rawB = statsB[metric.key];
        
        let valA = rawA;
        let valB = rawB;
        
        // Impute defaults for comparison bar calculations
        if (valA === null) {
            if (metric.key === 'age') valA = 31.5;
            else if (metric.key === 'layoff_days') valA = 196;
            else valA = 0.5;
        }
        if (valB === null) {
            if (metric.key === 'age') valB = 31.5;
            else if (metric.key === 'layoff_days') valB = 196;
            else valB = 0.5;
        }
        
        // Determine who is better
        let isABetter = false;
        let isBBetter = false;
        
        if (valA !== valB) {
            if (metric.lowerIsBetter) {
                isABetter = valA < valB;
                isBBetter = valB < valA;
            } else {
                isABetter = valA > valB;
                isBBetter = valB > valA;
            }
        }
        
        // Render horizontal comparison visual bar split ratio
        let pctA = 50;
        let pctB = 50;
        const total = valA + valB;
        if (total > 0) {
            if (metric.lowerIsBetter) {
                // Invert ratio because lower is better
                const factorA = 1 / Math.max(0.1, valA);
                const factorB = 1 / Math.max(0.1, valB);
                const factorTotal = factorA + factorB;
                pctA = (factorA / factorTotal) * 100;
                pctB = 100 - pctA;
            } else {
                pctA = (valA / total) * 100;
                pctB = 100 - pctA;
            }
        }
        
        const row = document.createElement('div');
        row.className = 'comparison-row';
        row.innerHTML = `
            <div class="comparison-row-meta">
                <span class="comp-val-a ${isABetter ? 'better' : ''}">${metric.format(rawA)}</span>
                <span class="comp-metric-label">${metric.label}</span>
                <span class="comp-val-b ${isBBetter ? 'better' : ''}">${metric.format(rawB)}</span>
            </div>
            <div class="comparison-visual-bar">
                <div class="visual-fill-a ${isABetter ? 'better' : ''}" style="width: ${pctA}%;"></div>
                <div class="visual-divider"></div>
                <div class="visual-fill-b ${isBBetter ? 'better' : ''}" style="width: ${pctB}%;"></div>
            </div>
        `;
        elements.comparisonStatsList.appendChild(row);
    });
    
    // Reveal results panel card
    elements.resultsCard.classList.remove('hidden');
    elements.resultsCard.scrollIntoView({ behavior: 'smooth' });
}

// Database Explorer Tab controller
function setupDatabase() {
    // Search listener
    elements.dbSearch.addEventListener('input', (e) => {
        state.db.searchQuery = e.target.value.trim().toLowerCase();
        state.db.currentPage = 1; // Reset to page 1 on search
        filterDatabaseFighters();
    });
    
    // Pagination buttons
    elements.btnPrevPage.addEventListener('click', () => {
        if (state.db.currentPage > 1) {
            state.db.currentPage--;
            renderDatabaseTable();
        }
    });
    
    elements.btnNextPage.addEventListener('click', () => {
        const totalPages = Math.ceil(state.db.filteredFighters.length / state.db.pageSize);
        if (state.db.currentPage < totalPages) {
            state.db.currentPage++;
            renderDatabaseTable();
        }
    });
    
    // Table Headers Sorting
    elements.tableHeaders.forEach(th => {
        th.addEventListener('click', () => {
            const sortBy = th.getAttribute('data-sort');
            
            // Toggle directions
            if (state.db.sortBy === sortBy) {
                state.db.sortDesc = !state.db.sortDesc;
            } else {
                state.db.sortBy = sortBy;
                state.db.sortDesc = sortBy !== 'name'; // default descending for stats numbers, ascending for name
            }
            
            // Update icons
            elements.tableHeaders.forEach(h => {
                const icon = h.querySelector('i');
                if (h.getAttribute('data-sort') === state.db.sortBy) {
                    icon.setAttribute('data-lucide', state.db.sortDesc ? 'arrow-down' : 'arrow-up');
                } else {
                    icon.setAttribute('data-lucide', 'arrow-up-down');
                }
            });
            lucide.createIcons({attrs: {'data-lucide': true}});
            
            // Sort, reset page and re-render
            state.db.currentPage = 1;
            sortDatabaseFighters();
        });
    });
}

function filterDatabaseFighters() {
    const q = state.db.searchQuery;
    
    if (q === '') {
        state.db.filteredFighters = [...state.fighters];
    } else {
        state.db.filteredFighters = state.fighters.filter(f => 
            f.name.toLowerCase().includes(q)
        );
    }
    
    sortDatabaseFighters();
}

function sortDatabaseFighters() {
    const field = state.db.sortBy;
    const desc = state.db.sortDesc;
    
    state.db.filteredFighters.sort((a, b) => {
        let valA = a[field];
        let valB = b[field];
        
        // Handle Null values in sorting by pushing them to the bottom
        if (valA === null && valB === null) return 0;
        if (valA === null) return 1;
        if (valB === null) return -1;
        
        if (field === 'name') {
            return desc ? valB.localeCompare(valA) : valA.localeCompare(valB);
        } else {
            return desc ? valB - valA : valA - valB;
        }
    });
    
    renderDatabaseTable();
}

function renderDatabaseTable() {
    const list = state.db.filteredFighters;
    const start = (state.db.currentPage - 1) * state.db.pageSize;
    const end = start + state.db.pageSize;
    const paginated = list.slice(start, end);
    const totalPages = Math.max(1, Math.ceil(list.length / state.db.pageSize));
    
    // Update showing info texts
    elements.dbCountShowing.textContent = list.length.toLocaleString();
    elements.paginationInfoText.textContent = `Page ${state.db.currentPage} of ${totalPages}`;
    
    // Disable/enable pagination buttons
    elements.btnPrevPage.disabled = state.db.currentPage === 1;
    elements.btnNextPage.disabled = state.db.currentPage === totalPages;
    
    elements.dbTableBody.innerHTML = '';
    
    if (paginated.length === 0) {
        elements.dbTableBody.innerHTML = `
            <tr>
                <td colspan="7" class="text-muted" style="text-align: center; padding: 40px;">
                    No matching fighters found.
                </td>
            </tr>
        `;
        return;
    }
    
    paginated.forEach(f => {
        const tr = document.createElement('tr');
        
        const displayAge = f.age !== null ? f.age.toFixed(1) : '<span class="text-muted">Estimated</span>';
        const displayFights = f.prior_fights + 1;
        const displayWinPct = f.win_pct !== null ? `${(f.win_pct * 100).toFixed(0)}%` : '<span class="text-muted">Estimated</span>';
        const displayFinish = f.finish_rate !== null ? `${(f.finish_rate * 100).toFixed(0)}%` : '<span class="text-muted">Estimated</span>';
        const displayDecision = f.decision_rate !== null ? `${(f.decision_rate * 100).toFixed(0)}%` : '<span class="text-muted">Estimated</span>';
        const displayLayoff = f.layoff_days !== null ? `${f.layoff_days}d` : '<span class="text-muted">Estimated</span>';
        
        tr.innerHTML = `
            <td class="fighter-name-cell">${f.name}</td>
            <td>${displayAge}</td>
            <td>${displayFights}</td>
            <td>${displayWinPct}</td>
            <td>${displayFinish}</td>
            <td>${displayDecision}</td>
            <td>${displayLayoff}</td>
        `;
        elements.dbTableBody.appendChild(tr);
    });
}

// Retraining section logic
function setupRetraining() {
    // Dropzone logic
    const zone = elements.uploadZone;
    
    zone.addEventListener('click', () => elements.csvFileInput.click());
    
    elements.csvFileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            handleFileSelected(e.target.files[0]);
        }
    });
    
    zone.addEventListener('dragover', (e) => {
        e.preventDefault();
        zone.style.borderColor = 'var(--gold)';
        zone.style.backgroundColor = 'rgba(255, 190, 11, 0.03)';
    });
    
    zone.addEventListener('dragleave', () => {
        zone.style.borderColor = 'var(--border-color)';
        zone.style.backgroundColor = 'rgba(255,255,255,0.01)';
    });
    
    zone.addEventListener('drop', (e) => {
        e.preventDefault();
        zone.style.borderColor = 'var(--border-color)';
        zone.style.backgroundColor = 'rgba(255,255,255,0.01)';
        
        if (e.dataTransfer.files.length > 0) {
            handleFileSelected(e.dataTransfer.files[0]);
        }
    });
    
    elements.btnRemoveFile.addEventListener('click', (e) => {
        e.stopPropagation(); // Stop trigger upload click
        state.uploadedFile = null;
        elements.csvFileInput.value = '';
        elements.uploadProgressContainer.classList.add('hidden');
        elements.uploadZone.classList.remove('hidden');
    });
    
    elements.btnSubmitCsv.addEventListener('click', submitCsvRetrain);
}

function handleFileSelected(file) {
    if (!file.name.endsWith('.csv')) {
        showToast('Please select a valid CSV file.', 'error');
        return;
    }
    state.uploadedFile = file;
    elements.uploadedFileName.textContent = file.name;
    elements.uploadZone.classList.add('hidden');
    elements.uploadProgressContainer.classList.remove('hidden');
    logToConsole(`Selected training dataset file: ${file.name} (${Math.round(file.size / 1024)} KB)`);
}

async function submitCsvRetrain() {
    if (!state.uploadedFile) return;
    
    elements.btnSubmitCsv.disabled = true;
    elements.btnSubmitCsv.innerHTML = '<div class="spinner-small"></div> <span>RETRAINING...</span>';
    
    logToConsole(`Uploading dataset ${state.uploadedFile.name} to server for processing...`, 'cmd');
    
    const formData = new FormData();
    formData.append('file', state.uploadedFile);
    
    try {
        const response = await fetch('/api/retrain', {
            method: 'POST',
            body: formData
        });
        
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Retraining failed');
        
        logToConsole(`Server response: ${data.message}`, 'success');
        logToConsole(`Pipeline updated successfully. History size now is: ${data.total_fights} fights.`, 'success');
        showToast('Model retrained successfully!', 'success');
        
        // Refresh local memory of fighters list
        await fetchFighters();
        
        // Clear file input
        state.uploadedFile = null;
        elements.csvFileInput.value = '';
        elements.uploadProgressContainer.classList.add('hidden');
        elements.uploadZone.classList.remove('hidden');
        
    } catch (err) {
        logToConsole(`ERROR DURING RETRAINING: ${err.message}`, 'error');
        showToast(err.message, 'error');
    } finally {
        elements.btnSubmitCsv.disabled = false;
        elements.btnSubmitCsv.innerHTML = '<i data-lucide="play"></i> <span>RETRAIN WITH CSV</span>';
        lucide.createIcons({attrs: {'data-lucide': true}});
    }
}

// Forms submission handlers
function setupForms() {
    elements.manualFightForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const submitBtn = elements.manualFightForm.querySelector('button[type="submit"]');
        const defaultText = submitBtn.innerHTML;
        
        const payload = {
            Event_Date: document.getElementById('form-date').value,
            Fighter_1: document.getElementById('form-fighter1').value.trim(),
            Fighter_2: document.getElementById('form-fighter2').value.trim(),
            Winner: '', // Set below
            Method: document.getElementById('form-method').value
        };
        
        const winnerChoice = document.getElementById('form-winner').value;
        payload.Winner = winnerChoice === 'fighter1' ? payload.Fighter_1 : payload.Fighter_2;
        
        if (payload.Fighter_1 === payload.Fighter_2) {
            showToast('Fighter 1 and Fighter 2 must be different names.', 'error');
            return;
        }
        
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<div class="spinner-small"></div> <span>SAVING & RETRAINING...</span>';
        
        logToConsole(`Sending manual outcome: ${payload.Fighter_1} vs ${payload.Fighter_2} (Won by ${payload.Winner} via ${payload.Method})`, 'cmd');
        
        try {
            const response = await fetch('/api/retrain', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Failed to submit fight');
            
            logToConsole(`Manual result registered. ${data.message}`, 'success');
            showToast('Fight added and model retrained!', 'success');
            
            // Clear Form
            elements.manualFightForm.reset();
            
            // Reload database
            await fetchFighters();
            
        } catch (err) {
            logToConsole(`MANUAL RESULT ERROR: ${err.message}`, 'error');
            showToast(err.message, 'error');
        } finally {
            submitBtn.disabled = false;
            submitBtn.innerHTML = defaultText;
            lucide.createIcons({attrs: {'data-lucide': true}});
        }
    });
}
