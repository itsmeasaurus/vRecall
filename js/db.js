/**
 * vRecall - IndexedDB Module
 * Handles all database operations for vocabulary storage
 */

const VocabDB = (function() {
  const DB_NAME = 'vRecallDB';
  const DB_VERSION = 1;
  const STORE_VOCABULARY = 'vocabulary';
  const STORE_SETTINGS = 'settings';

  let db = null;

  /**
   * Initialize the database
   * @returns {Promise<IDBDatabase>}
   */
  function init() {
    return new Promise((resolve, reject) => {
      if (db) {
        resolve(db);
        return;
      }

      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = () => {
        reject(new Error('Failed to open database'));
      };

      request.onsuccess = (event) => {
        db = event.target.result;
        resolve(db);
      };

      request.onupgradeneeded = (event) => {
        const database = event.target.result;

        // Create vocabulary store
        if (!database.objectStoreNames.contains(STORE_VOCABULARY)) {
          const vocabStore = database.createObjectStore(STORE_VOCABULARY, { keyPath: 'id' });
          vocabStore.createIndex('word', 'word', { unique: false });
          vocabStore.createIndex('status', 'status', { unique: false });
          vocabStore.createIndex('nextReviewAt', 'nextReviewAt', { unique: false });
          vocabStore.createIndex('addedAt', 'addedAt', { unique: false });
        }

        // Create settings store
        if (!database.objectStoreNames.contains(STORE_SETTINGS)) {
          database.createObjectStore(STORE_SETTINGS, { keyPath: 'key' });
        }
      };
    });
  }

  /**
   * Generate a unique ID
   * @returns {string}
   */
  function generateId() {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Add a new word to the vocabulary
   * @param {Object} wordData
   * @returns {Promise<Object>}
   */
  async function addWord(wordData) {
    await init();

    const now = Date.now();
    const word = {
      id: generateId(),
      word: wordData.word.toLowerCase().trim(),
      definition: wordData.definition,
      examples: wordData.examples || [],
      phonetic: wordData.phonetic || '',
      partOfSpeech: wordData.partOfSpeech || '',
      addedAt: now,
      reviewCount: 0,
      lastReviewedAt: null,
      nextReviewAt: now + (1 * 60 * 60 * 1000), // First review in 1 hour
      status: 'active',
      userNotes: '',
      createdAt: now,
      updatedAt: now
    };

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_VOCABULARY], 'readwrite');
      const store = transaction.objectStore(STORE_VOCABULARY);
      const request = store.add(word);

      request.onsuccess = () => resolve(word);
      request.onerror = () => reject(new Error('Failed to add word'));
    });
  }

  /**
   * Get a word by ID
   * @param {string} id
   * @returns {Promise<Object|null>}
   */
  async function getWord(id) {
    await init();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_VOCABULARY], 'readonly');
      const store = transaction.objectStore(STORE_VOCABULARY);
      const request = store.get(id);

      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(new Error('Failed to get word'));
    });
  }

  /**
   * Get all words
   * @param {string} status - Filter by status ('active', 'mastered', 'all')
   * @returns {Promise<Array>}
   */
  async function getAllWords(status = 'all') {
    await init();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_VOCABULARY], 'readonly');
      const store = transaction.objectStore(STORE_VOCABULARY);
      const request = store.getAll();

      request.onsuccess = () => {
        let words = request.result || [];

        if (status !== 'all') {
          words = words.filter(w => w.status === status);
        }

        // Sort by addedAt descending (newest first)
        words.sort((a, b) => b.addedAt - a.addedAt);
        resolve(words);
      };
      request.onerror = () => reject(new Error('Failed to get words'));
    });
  }

  /**
   * Get words due for review
   * @returns {Promise<Array>}
   */
  async function getDueWords() {
    await init();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_VOCABULARY], 'readonly');
      const store = transaction.objectStore(STORE_VOCABULARY);
      const index = store.index('nextReviewAt');
      const now = Date.now();
      const range = IDBKeyRange.upperBound(now);
      const request = index.getAll(range);

      request.onsuccess = () => {
        const words = (request.result || []).filter(w => w.status === 'active');
        resolve(words);
      };
      request.onerror = () => reject(new Error('Failed to get due words'));
    });
  }

  /**
   * Update a word
   * @param {string} id
   * @param {Object} updates
   * @returns {Promise<Object>}
   */
  async function updateWord(id, updates) {
    await init();

    const word = await getWord(id);
    if (!word) {
      throw new Error('Word not found');
    }

    const updatedWord = {
      ...word,
      ...updates,
      updatedAt: Date.now()
    };

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_VOCABULARY], 'readwrite');
      const store = transaction.objectStore(STORE_VOCABULARY);
      const request = store.put(updatedWord);

      request.onsuccess = () => resolve(updatedWord);
      request.onerror = () => reject(new Error('Failed to update word'));
    });
  }

  /**
   * Delete a word
   * @param {string} id
   * @returns {Promise<void>}
   */
  async function deleteWord(id) {
    await init();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_VOCABULARY], 'readwrite');
      const store = transaction.objectStore(STORE_VOCABULARY);
      const request = store.delete(id);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(new Error('Failed to delete word'));
    });
  }

  /**
   * Mark a word as reviewed and calculate next review time
   * @param {string} id
   * @returns {Promise<Object>}
   */
  async function markReviewed(id) {
    const word = await getWord(id);
    if (!word) {
      throw new Error('Word not found');
    }

    const now = Date.now();
    const newReviewCount = word.reviewCount + 1;
    const nextReviewAt = calculateNextReview(newReviewCount, now);

    return updateWord(id, {
      reviewCount: newReviewCount,
      lastReviewedAt: now,
      nextReviewAt: nextReviewAt
    });
  }

  /**
   * Mark a word as mastered
   * @param {string} id
   * @returns {Promise<Object>}
   */
  async function markMastered(id) {
    return updateWord(id, {
      status: 'mastered',
      nextReviewAt: null
    });
  }

  /**
   * Reactivate a mastered word
   * @param {string} id
   * @returns {Promise<Object>}
   */
  async function reactivateWord(id) {
    const now = Date.now();
    return updateWord(id, {
      status: 'active',
      nextReviewAt: now + (1 * 60 * 60 * 1000) // Review in 1 hour
    });
  }

  /**
   * Calculate the next review time based on spaced repetition intervals
   * @param {number} reviewCount
   * @param {number} lastReviewTime
   * @returns {number}
   */
  function calculateNextReview(reviewCount, lastReviewTime) {
    const intervals = [
      1 * 60 * 60 * 1000,        // 1 hour
      12 * 60 * 60 * 1000,       // 12 hours
      1 * 24 * 60 * 60 * 1000,   // 1 day
      3 * 24 * 60 * 60 * 1000,   // 3 days
      7 * 24 * 60 * 60 * 1000,   // 7 days
      14 * 24 * 60 * 60 * 1000,  // 14 days
      30 * 24 * 60 * 60 * 1000,  // 30 days
      60 * 24 * 60 * 60 * 1000   // 60 days (maintenance)
    ];

    const intervalIndex = Math.min(reviewCount, intervals.length - 1);
    return lastReviewTime + intervals[intervalIndex];
  }

  /**
   * Check if a word already exists
   * @param {string} wordText
   * @returns {Promise<boolean>}
   */
  async function wordExists(wordText) {
    await init();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_VOCABULARY], 'readonly');
      const store = transaction.objectStore(STORE_VOCABULARY);
      const index = store.index('word');
      const request = index.get(wordText.toLowerCase().trim());

      request.onsuccess = () => resolve(!!request.result);
      request.onerror = () => reject(new Error('Failed to check word'));
    });
  }

  /**
   * Get word count by status
   * @returns {Promise<Object>}
   */
  async function getWordCounts() {
    const allWords = await getAllWords('all');
    return {
      total: allWords.length,
      active: allWords.filter(w => w.status === 'active').length,
      mastered: allWords.filter(w => w.status === 'mastered').length
    };
  }

  // Settings methods

  /**
   * Get a setting value
   * @param {string} key
   * @param {*} defaultValue
   * @returns {Promise<*>}
   */
  async function getSetting(key, defaultValue = null) {
    await init();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_SETTINGS], 'readonly');
      const store = transaction.objectStore(STORE_SETTINGS);
      const request = store.get(key);

      request.onsuccess = () => {
        resolve(request.result ? request.result.value : defaultValue);
      };
      request.onerror = () => reject(new Error('Failed to get setting'));
    });
  }

  /**
   * Set a setting value
   * @param {string} key
   * @param {*} value
   * @returns {Promise<void>}
   */
  async function setSetting(key, value) {
    await init();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_SETTINGS], 'readwrite');
      const store = transaction.objectStore(STORE_SETTINGS);
      const request = store.put({ key, value });

      request.onsuccess = () => resolve();
      request.onerror = () => reject(new Error('Failed to save setting'));
    });
  }

  /**
   * Get all settings
   * @returns {Promise<Object>}
   */
  async function getAllSettings() {
    await init();

    const defaults = {
      notificationsEnabled: true,
      dailyReviewLimit: 5,
      quietHoursStart: '22:00',
      quietHoursEnd: '07:00',
      theme: 'dark'
    };

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_SETTINGS], 'readonly');
      const store = transaction.objectStore(STORE_SETTINGS);
      const request = store.getAll();

      request.onsuccess = () => {
        const settings = { ...defaults };
        (request.result || []).forEach(item => {
          settings[item.key] = item.value;
        });
        resolve(settings);
      };
      request.onerror = () => reject(new Error('Failed to get settings'));
    });
  }

  // Public API
  return {
    init,
    addWord,
    getWord,
    getAllWords,
    getDueWords,
    updateWord,
    deleteWord,
    markReviewed,
    markMastered,
    reactivateWord,
    wordExists,
    getWordCounts,
    getSetting,
    setSetting,
    getAllSettings,
    calculateNextReview
  };
})();
