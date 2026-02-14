/**
 * vRecall - Main Application
 * Vocabulary Learning PWA
 */

const App = (function() {
  // DOM Elements
  let elements = {};

  // State
  let currentFilter = 'active';
  let currentWordId = null;
  let pendingWord = null;

  /**
   * Initialize the application
   */
  async function init() {
    // Cache DOM elements
    cacheElements();

    // Initialize database
    await VocabDB.init();

    // Load and apply settings
    await loadSettings();

    // Set up event listeners
    setupEventListeners();

    // Load vocabulary list
    await loadVocabularyList();

    // Register service worker
    registerServiceWorker();

    // Initialize notifications
    await initNotifications();

    // Check for due reviews on app focus
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        NotificationManager.checkDueReviews();
        loadVocabularyList();
      }
    });
  }

  /**
   * Cache DOM elements for quick access
   */
  function cacheElements() {
    elements = {
      // Notification Test
      notificationTestSection: document.getElementById('notificationTestSection'),
      testNotificationBtn: document.getElementById('testNotificationBtn'),
      statusIcon: document.getElementById('statusIcon'),
      statusTitle: document.getElementById('statusTitle'),
      statusMessage: document.getElementById('statusMessage'),
      notificationStatus: document.getElementById('notificationStatus'),

      // Input
      wordInput: document.getElementById('wordInput'),
      pushWordBtn: document.getElementById('pushWordBtn'),

      // Preview
      previewSection: document.getElementById('previewSection'),
      previewWord: document.getElementById('previewWord'),
      previewPos: document.getElementById('previewPos'),
      previewDefinition: document.getElementById('previewDefinition'),
      previewExample: document.getElementById('previewExample'),
      previewExampleText: document.getElementById('previewExampleText'),
      cancelWordBtn: document.getElementById('cancelWordBtn'),
      saveWordBtn: document.getElementById('saveWordBtn'),

      // Loading
      loadingSection: document.getElementById('loadingSection'),

      // Error
      errorSection: document.getElementById('errorSection'),
      errorTitle: document.getElementById('errorTitle'),
      errorMessage: document.getElementById('errorMessage'),
      cancelErrorBtn: document.getElementById('cancelErrorBtn'),
      customDefBtn: document.getElementById('customDefBtn'),

      // Custom Definition Modal
      customDefModal: document.getElementById('customDefModal'),
      customWord: document.getElementById('customWord'),
      customDefinition: document.getElementById('customDefinition'),
      customExample: document.getElementById('customExample'),
      cancelCustomBtn: document.getElementById('cancelCustomBtn'),
      saveCustomBtn: document.getElementById('saveCustomBtn'),

      // Vocabulary List
      vocabularyList: document.getElementById('vocabularyList'),
      emptyState: document.getElementById('emptyState'),
      filterTabs: document.querySelectorAll('.filter-tab'),

      // Word Detail Modal
      wordDetailModal: document.getElementById('wordDetailModal'),
      detailWord: document.getElementById('detailWord'),
      detailPos: document.getElementById('detailPos'),
      detailStatus: document.getElementById('detailStatus'),
      detailDefinition: document.getElementById('detailDefinition'),
      detailExamples: document.getElementById('detailExamples'),
      detailReviewCount: document.getElementById('detailReviewCount'),
      detailNextReview: document.getElementById('detailNextReview'),
      detailAddedAt: document.getElementById('detailAddedAt'),
      closeDetailBtn: document.getElementById('closeDetailBtn'),
      deleteWordBtn: document.getElementById('deleteWordBtn'),
      reviewNowBtn: document.getElementById('reviewNowBtn'),
      markMasteredBtn: document.getElementById('markMasteredBtn'),
      masteredBtnText: document.getElementById('masteredBtnText'),

      // Settings
      settingsBtn: document.getElementById('settingsBtn'),
      settingsModal: document.getElementById('settingsModal'),
      closeSettingsBtn: document.getElementById('closeSettingsBtn'),
      notificationsToggle: document.getElementById('notificationsToggle'),
      dailyLimitSelect: document.getElementById('dailyLimitSelect'),
      quietStart: document.getElementById('quietStart'),
      quietEnd: document.getElementById('quietEnd'),
      themeSelect: document.getElementById('themeSelect'),
      totalWordCount: document.getElementById('totalWordCount'),

      // Toast
      toast: document.getElementById('toast'),
      toastMessage: document.getElementById('toastMessage')
    };
  }

  /**
   * Set up event listeners
   */
  function setupEventListeners() {
    // Notification test
    elements.testNotificationBtn.addEventListener('click', handleTestNotification);

    // Word input
    elements.pushWordBtn.addEventListener('click', handlePushWord);
    elements.wordInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') handlePushWord();
    });

    // Preview actions
    elements.cancelWordBtn.addEventListener('click', hidePreview);
    elements.saveWordBtn.addEventListener('click', handleSaveWord);

    // Error actions
    elements.cancelErrorBtn.addEventListener('click', hideError);
    elements.customDefBtn.addEventListener('click', showCustomDefModal);

    // Custom definition modal
    elements.cancelCustomBtn.addEventListener('click', hideCustomDefModal);
    elements.saveCustomBtn.addEventListener('click', handleSaveCustomWord);

    // Filter tabs
    elements.filterTabs.forEach(tab => {
      tab.addEventListener('click', () => handleFilterChange(tab));
    });

    // Word detail modal
    elements.closeDetailBtn.addEventListener('click', hideWordDetail);
    elements.deleteWordBtn.addEventListener('click', handleDeleteWord);
    elements.reviewNowBtn.addEventListener('click', handleReviewNow);
    elements.markMasteredBtn.addEventListener('click', handleToggleMastered);

    // Settings modal
    elements.settingsBtn.addEventListener('click', showSettings);
    elements.closeSettingsBtn.addEventListener('click', hideSettings);
    elements.notificationsToggle.addEventListener('change', handleNotificationToggle);
    elements.dailyLimitSelect.addEventListener('change', handleDailyLimitChange);
    elements.quietStart.addEventListener('change', handleQuietHoursChange);
    elements.quietEnd.addEventListener('change', handleQuietHoursChange);
    elements.themeSelect.addEventListener('change', handleThemeChange);

    // Close modals on backdrop click
    [elements.wordDetailModal, elements.settingsModal, elements.customDefModal].forEach(modal => {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) {
          modal.classList.add('hidden');
        }
      });
    });

    // Handle notification clicks
    window.addEventListener('notification-click', async (e) => {
      const word = await VocabDB.getWord(e.detail.wordId);
      if (word) {
        showWordDetail(word);
      }
    });
  }

  /**
   * Handle "Push Word" button click
   */
  async function handlePushWord() {
    const word = elements.wordInput.value.trim();

    if (!word) {
      showToast('Please enter a word');
      return;
    }

    // Check if word already exists
    const exists = await VocabDB.wordExists(word);
    if (exists) {
      showToast('This word is already in your vocabulary');
      return;
    }

    // Show loading
    showLoading();
    hidePreview();
    hideError();

    try {
      // Fetch definition from API
      const wordData = await DictionaryAPI.lookupWord(word);
      pendingWord = wordData;

      // Show preview
      showPreview(wordData);
    } catch (error) {
      // Show error
      const errorInfo = DictionaryAPI.getErrorMessage(error);
      showError(errorInfo.title, errorInfo.message, word);
    } finally {
      hideLoading();
    }
  }

  /**
   * Show word preview
   */
  function showPreview(wordData) {
    elements.previewWord.textContent = wordData.word;
    elements.previewPos.textContent = wordData.partOfSpeech;
    elements.previewDefinition.textContent = wordData.definition;

    if (wordData.examples && wordData.examples.length > 0) {
      elements.previewExampleText.textContent = wordData.examples[0];
      elements.previewExample.classList.remove('hidden');
    } else {
      elements.previewExample.classList.add('hidden');
    }

    elements.previewSection.classList.remove('hidden');
  }

  /**
   * Hide word preview
   */
  function hidePreview() {
    elements.previewSection.classList.add('hidden');
    pendingWord = null;
  }

  /**
   * Show loading state
   */
  function showLoading() {
    elements.loadingSection.classList.remove('hidden');
  }

  /**
   * Hide loading state
   */
  function hideLoading() {
    elements.loadingSection.classList.add('hidden');
  }

  /**
   * Show error state
   */
  function showError(title, message, word) {
    elements.errorTitle.textContent = title;
    elements.errorMessage.textContent = message;
    elements.customWord.value = word;
    pendingWord = { word, definition: '', examples: [], partOfSpeech: '' };
    elements.errorSection.classList.remove('hidden');
  }

  /**
   * Hide error state
   */
  function hideError() {
    elements.errorSection.classList.add('hidden');
    pendingWord = null;
  }

  /**
   * Show custom definition modal
   */
  function showCustomDefModal() {
    hideError();
    elements.customDefinition.value = '';
    elements.customExample.value = '';
    elements.customDefModal.classList.remove('hidden');
    elements.customDefinition.focus();
  }

  /**
   * Hide custom definition modal
   */
  function hideCustomDefModal() {
    elements.customDefModal.classList.add('hidden');
    pendingWord = null;
  }

  /**
   * Handle saving a word from preview
   */
  async function handleSaveWord() {
    if (!pendingWord) return;

    try {
      await VocabDB.addWord(pendingWord);
      showToast(`"${pendingWord.word}" added to your vocabulary`);
      elements.wordInput.value = '';
      hidePreview();
      await loadVocabularyList();
    } catch (error) {
      showToast('Failed to save word');
      console.error('Save error:', error);
    }
  }

  /**
   * Handle saving a custom word
   */
  async function handleSaveCustomWord() {
    const word = elements.customWord.value.trim();
    const definition = elements.customDefinition.value.trim();
    const example = elements.customExample.value.trim();

    if (!definition) {
      showToast('Please enter a definition');
      return;
    }

    try {
      await VocabDB.addWord({
        word,
        definition,
        examples: example ? [example] : [],
        partOfSpeech: '',
        phonetic: ''
      });

      showToast(`"${word}" added to your vocabulary`);
      elements.wordInput.value = '';
      hideCustomDefModal();
      await loadVocabularyList();
    } catch (error) {
      showToast('Failed to save word');
      console.error('Save error:', error);
    }
  }

  /**
   * Handle filter tab change
   */
  function handleFilterChange(tab) {
    elements.filterTabs.forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    currentFilter = tab.dataset.filter;
    loadVocabularyList();
  }

  /**
   * Load and display vocabulary list
   */
  async function loadVocabularyList() {
    try {
      const words = await VocabDB.getAllWords(currentFilter);
      const counts = await VocabDB.getWordCounts();

      // Update word count in settings
      elements.totalWordCount.textContent = `${counts.total} words`;

      if (words.length === 0) {
        elements.vocabularyList.innerHTML = '';
        elements.emptyState.classList.remove('hidden');
        return;
      }

      elements.emptyState.classList.add('hidden');
      elements.vocabularyList.innerHTML = words.map(word => createWordItem(word)).join('');

      // Add click handlers to word items
      elements.vocabularyList.querySelectorAll('.vocabulary-item').forEach(item => {
        item.addEventListener('click', async () => {
          const word = await VocabDB.getWord(item.dataset.id);
          if (word) showWordDetail(word);
        });
      });
    } catch (error) {
      console.error('Failed to load vocabulary:', error);
      showToast('Failed to load vocabulary');
    }
  }

  /**
   * Create HTML for a word list item
   */
  function createWordItem(word) {
    const nextReview = word.status === 'active' && word.nextReviewAt
      ? NotificationManager.formatTimeUntil(word.nextReviewAt)
      : '';

    return `
      <div class="vocabulary-item" data-id="${word.id}">
        <div class="vocabulary-item-content">
          <div class="vocabulary-item-word">${escapeHtml(word.word)}</div>
          <div class="vocabulary-item-definition">${escapeHtml(word.definition)}</div>
        </div>
        <div class="vocabulary-item-meta">
          <span class="vocabulary-item-status ${word.status}">${word.status}</span>
          ${nextReview ? `<span class="vocabulary-item-next-review">${nextReview}</span>` : ''}
        </div>
      </div>
    `;
  }

  /**
   * Show word detail modal
   */
  function showWordDetail(word) {
    currentWordId = word.id;

    elements.detailWord.textContent = word.word;
    elements.detailPos.textContent = word.partOfSpeech || '';
    elements.detailStatus.textContent = word.status;
    elements.detailStatus.className = `detail-status ${word.status}`;
    elements.detailDefinition.textContent = word.definition;

    // Examples
    if (word.examples && word.examples.length > 0) {
      elements.detailExamples.innerHTML = word.examples
        .map(ex => `<div class="detail-example-item">"${escapeHtml(ex)}"</div>`)
        .join('');
    } else {
      elements.detailExamples.innerHTML = '<p class="text-muted">No examples available</p>';
    }

    // Stats
    elements.detailReviewCount.textContent = word.reviewCount;
    elements.detailNextReview.textContent = word.status === 'active' && word.nextReviewAt
      ? NotificationManager.formatTimeUntil(word.nextReviewAt)
      : '-';
    elements.detailAddedAt.textContent = formatDateShort(word.addedAt);

    // Update mastered button text
    elements.masteredBtnText.textContent = word.status === 'mastered' ? 'Reactivate' : 'Mark Mastered';

    elements.wordDetailModal.classList.remove('hidden');
  }

  /**
   * Hide word detail modal
   */
  function hideWordDetail() {
    elements.wordDetailModal.classList.add('hidden');
    currentWordId = null;
  }

  /**
   * Handle delete word
   */
  async function handleDeleteWord() {
    if (!currentWordId) return;

    const word = await VocabDB.getWord(currentWordId);
    if (!word) return;

    if (confirm(`Are you sure you want to delete "${word.word}"?`)) {
      try {
        await VocabDB.deleteWord(currentWordId);
        showToast(`"${word.word}" deleted`);
        hideWordDetail();
        await loadVocabularyList();
      } catch (error) {
        showToast('Failed to delete word');
      }
    }
  }

  /**
   * Handle review now
   */
  async function handleReviewNow() {
    if (!currentWordId) return;

    try {
      const word = await VocabDB.markReviewed(currentWordId);
      showToast(`Reviewed "${word.word}"`);

      // Update the modal
      elements.detailReviewCount.textContent = word.reviewCount;
      elements.detailNextReview.textContent = NotificationManager.formatTimeUntil(word.nextReviewAt);

      await loadVocabularyList();
    } catch (error) {
      showToast('Failed to mark as reviewed');
    }
  }

  /**
   * Handle toggle mastered status
   */
  async function handleToggleMastered() {
    if (!currentWordId) return;

    try {
      const word = await VocabDB.getWord(currentWordId);
      if (!word) return;

      if (word.status === 'mastered') {
        const updated = await VocabDB.reactivateWord(currentWordId);
        showToast(`"${updated.word}" reactivated`);
        elements.detailStatus.textContent = 'active';
        elements.detailStatus.className = 'detail-status active';
        elements.masteredBtnText.textContent = 'Mark Mastered';
        elements.detailNextReview.textContent = NotificationManager.formatTimeUntil(updated.nextReviewAt);
      } else {
        const updated = await VocabDB.markMastered(currentWordId);
        showToast(`"${updated.word}" marked as mastered`);
        elements.detailStatus.textContent = 'mastered';
        elements.detailStatus.className = 'detail-status mastered';
        elements.masteredBtnText.textContent = 'Reactivate';
        elements.detailNextReview.textContent = '-';
      }

      await loadVocabularyList();
    } catch (error) {
      showToast('Failed to update word');
    }
  }

  /**
   * Show settings modal
   */
  async function showSettings() {
    const settings = await VocabDB.getAllSettings();
    const counts = await VocabDB.getWordCounts();

    elements.notificationsToggle.checked = settings.notificationsEnabled;
    elements.dailyLimitSelect.value = settings.dailyReviewLimit;
    elements.quietStart.value = settings.quietHoursStart;
    elements.quietEnd.value = settings.quietHoursEnd;
    elements.themeSelect.value = settings.theme;
    elements.totalWordCount.textContent = `${counts.total} words`;

    elements.settingsModal.classList.remove('hidden');
  }

  /**
   * Hide settings modal
   */
  function hideSettings() {
    elements.settingsModal.classList.add('hidden');
  }

  /**
   * Handle notification toggle
   */
  async function handleNotificationToggle() {
    const enabled = elements.notificationsToggle.checked;

    if (enabled) {
      const permission = await NotificationManager.requestPermission();
      if (permission !== 'granted') {
        elements.notificationsToggle.checked = false;
        showToast('Notification permission denied');
        updateNotificationStatus();
        return;
      }
    }

    await VocabDB.setSetting('notificationsEnabled', enabled);
    showToast(enabled ? 'Notifications enabled' : 'Notifications disabled');

    if (enabled) {
      NotificationManager.startPeriodicCheck();
    } else {
      NotificationManager.stopPeriodicCheck();
    }

    updateNotificationStatus();
  }

  /**
   * Handle daily limit change
   */
  async function handleDailyLimitChange() {
    const limit = parseInt(elements.dailyLimitSelect.value, 10);
    await VocabDB.setSetting('dailyReviewLimit', limit);
    showToast(`Daily limit set to ${limit}`);
  }

  /**
   * Handle quiet hours change
   */
  async function handleQuietHoursChange() {
    await VocabDB.setSetting('quietHoursStart', elements.quietStart.value);
    await VocabDB.setSetting('quietHoursEnd', elements.quietEnd.value);
  }

  /**
   * Handle theme change
   */
  async function handleThemeChange() {
    const theme = elements.themeSelect.value;
    await VocabDB.setSetting('theme', theme);
    applyTheme(theme);
  }

  /**
   * Load and apply settings
   */
  async function loadSettings() {
    const settings = await VocabDB.getAllSettings();
    applyTheme(settings.theme);
  }

  /**
   * Apply theme to document
   */
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
  }

  /**
   * Handle test notification button
   */
  async function handleTestNotification() {
    const permission = NotificationManager.getPermissionStatus();

    if (permission === 'denied') {
      showToast('Notification permission denied. Please enable in browser settings.');
      return;
    }

    if (permission === 'default') {
      const result = await NotificationManager.requestPermission();
      if (result !== 'granted') {
        showToast('Notification permission denied');
        updateNotificationStatus();
        return;
      }
    }

    // Create a test word
    const testWord = {
      id: 'test-notification',
      word: 'Test',
      definition: 'This is a test notification from vRecall!',
      examples: ['If you can see this, notifications are working correctly.']
    };

    const shown = await NotificationManager.showNotification(testWord);
    if (shown) {
      showToast('Test notification sent!');
    } else {
      showToast('Failed to send notification. Check settings or quiet hours.');
    }

    updateNotificationStatus();
  }

  /**
   * Update notification status display
   */
  async function updateNotificationStatus() {
    const supported = NotificationManager.isSupported();
    const permission = NotificationManager.getPermissionStatus();
    const settings = await VocabDB.getAllSettings();
    const status = await NotificationManager.getStatusInfo();

    elements.statusIcon.textContent = '';
    elements.notificationStatus.className = 'notification-status';

    if (!supported || permission === 'unsupported') {
      elements.notificationStatus.classList.add('unsupported');
      elements.statusTitle.textContent = 'Notifications Not Supported';
      elements.statusMessage.textContent = 'Your browser/device does not support web notifications. iOS Safari and iOS PWAs do not support notifications.';
      elements.testNotificationBtn.disabled = true;
      elements.testNotificationBtn.style.opacity = '0.5';
    } else if (permission === 'denied') {
      elements.notificationStatus.classList.add('denied');
      elements.statusTitle.textContent = 'Notifications Blocked';
      elements.statusMessage.textContent = 'Please enable notifications in your browser settings.';
      elements.testNotificationBtn.disabled = true;
      elements.testNotificationBtn.style.opacity = '0.5';
    } else if (permission === 'granted') {
      elements.notificationStatus.classList.add('granted');
      elements.statusTitle.textContent = 'Notifications Enabled';
      elements.statusMessage.textContent = `✓ Sent today: ${status.sentToday}/${status.dailyLimit} • Due words: ${status.dueCount}`;
      if (status.inQuietHours) {
        elements.statusMessage.textContent += ' • Currently in quiet hours';
      }
      elements.testNotificationBtn.disabled = false;
      elements.testNotificationBtn.style.opacity = '1';
    } else {
      elements.statusTitle.textContent = 'Notifications Available';
      elements.statusMessage.textContent = 'Click "Test Notification" to enable and test.';
      elements.testNotificationBtn.disabled = false;
      elements.testNotificationBtn.style.opacity = '1';
    }
  }

  /**
   * Initialize notifications
   */
  async function initNotifications() {
    await updateNotificationStatus();

    const settings = await VocabDB.getAllSettings();

    if (settings.notificationsEnabled && NotificationManager.isSupported()) {
      const permission = NotificationManager.getPermissionStatus();

      if (permission === 'granted') {
        NotificationManager.startPeriodicCheck();
      } else if (permission === 'default') {
        // Will request permission on first word save
      }
    }
  }

  /**
   * Register service worker
   */
  async function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      try {
        const registration = await navigator.serviceWorker.register('/sw.js');
        console.log('Service Worker registered:', registration.scope);
      } catch (error) {
        console.error('Service Worker registration failed:', error);
      }
    }
  }

  /**
   * Show toast message
   */
  function showToast(message, duration = 3000) {
    elements.toastMessage.textContent = message;
    elements.toast.classList.remove('hidden', 'toast-out');

    setTimeout(() => {
      elements.toast.classList.add('toast-out');
      setTimeout(() => {
        elements.toast.classList.add('hidden');
      }, 300);
    }, duration);
  }

  /**
   * Escape HTML entities
   */
  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  /**
   * Format date for display
   */
  function formatDateShort(timestamp) {
    if (!timestamp) return 'N/A';
    const date = new Date(timestamp);
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  }

  // Initialize when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // Public API (for debugging)
  return {
    showToast,
    loadVocabularyList
  };
})();
