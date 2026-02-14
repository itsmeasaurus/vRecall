/**
 * vRecall - Notifications Module
 * Handles notification permissions, scheduling, and display
 */

const NotificationManager = (function() {
  let checkInterval = null;
  let notificationCount = 0;
  let lastResetDate = null;

  /**
   * Check if notifications are supported
   * @returns {boolean}
   */
  function isSupported() {
    return 'Notification' in window;
  }

  /**
   * Get current permission status
   * @returns {string} - 'granted', 'denied', or 'default'
   */
  function getPermissionStatus() {
    if (!isSupported()) {
      return 'unsupported';
    }
    return Notification.permission;
  }

  /**
   * Request notification permission from user
   * @returns {Promise<string>} - Permission status
   */
  async function requestPermission() {
    if (!isSupported()) {
      return 'unsupported';
    }

    if (Notification.permission === 'granted') {
      return 'granted';
    }

    if (Notification.permission === 'denied') {
      return 'denied';
    }

    const permission = await Notification.requestPermission();
    return permission;
  }

  /**
   * Check if we're in quiet hours
   * @param {string} startTime - Start of quiet hours (HH:MM)
   * @param {string} endTime - End of quiet hours (HH:MM)
   * @returns {boolean}
   */
  function isQuietHours(startTime, endTime) {
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    const [startHour, startMin] = startTime.split(':').map(Number);
    const [endHour, endMin] = endTime.split(':').map(Number);

    const startMinutes = startHour * 60 + startMin;
    const endMinutes = endHour * 60 + endMin;

    // Handle overnight quiet hours (e.g., 22:00 to 07:00)
    if (startMinutes > endMinutes) {
      // Quiet hours span midnight
      return currentMinutes >= startMinutes || currentMinutes < endMinutes;
    } else {
      // Normal range
      return currentMinutes >= startMinutes && currentMinutes < endMinutes;
    }
  }

  /**
   * Check and reset daily notification count
   */
  function checkDailyReset() {
    const today = new Date().toDateString();
    if (lastResetDate !== today) {
      notificationCount = 0;
      lastResetDate = today;
    }
  }

  /**
   * Show a vocabulary review notification
   * @param {Object} word - The word object to show
   * @returns {boolean} - Whether the notification was shown
   */
  async function showNotification(word) {
    if (!isSupported() || Notification.permission !== 'granted') {
      return false;
    }

    // Get settings
    const settings = await VocabDB.getAllSettings();

    // Check if notifications are enabled
    if (!settings.notificationsEnabled) {
      return false;
    }

    // Check quiet hours
    if (isQuietHours(settings.quietHoursStart, settings.quietHoursEnd)) {
      return false;
    }

    // Check daily limit
    checkDailyReset();
    if (notificationCount >= settings.dailyReviewLimit) {
      return false;
    }

    // Construct notification body
    let body = word.definition;
    if (word.examples && word.examples.length > 0) {
      body += `\n\nExample: "${word.examples[0]}"`;
    }

    // Create and show notification
    try {
      const notification = new Notification('vRecall', {
        body: `${word.word}\n${body}`,
        icon: '/icons/icon-192.png',
        badge: '/icons/icon-96.png',
        tag: `review-${word.id}`,
        requireInteraction: false,
        silent: false
      });

      notification.onclick = () => {
        window.focus();
        notification.close();
        // Dispatch custom event for the app to handle
        window.dispatchEvent(new CustomEvent('notification-click', {
          detail: { wordId: word.id }
        }));
      };

      notificationCount++;

      // Mark as reviewed
      await VocabDB.markReviewed(word.id);

      return true;
    } catch (error) {
      console.error('Failed to show notification:', error);
      return false;
    }
  }

  /**
   * Check for due reviews and show notifications
   */
  async function checkDueReviews() {
    try {
      const settings = await VocabDB.getAllSettings();

      // Skip if notifications are disabled
      if (!settings.notificationsEnabled) {
        return;
      }

      // Skip during quiet hours
      if (isQuietHours(settings.quietHoursStart, settings.quietHoursEnd)) {
        return;
      }

      // Get due words
      const dueWords = await VocabDB.getDueWords();

      if (dueWords.length === 0) {
        return;
      }

      // Check daily limit
      checkDailyReset();
      const remaining = settings.dailyReviewLimit - notificationCount;

      if (remaining <= 0) {
        return;
      }

      // Show notifications for due words (up to remaining limit)
      const wordsToNotify = dueWords.slice(0, remaining);

      for (const word of wordsToNotify) {
        await showNotification(word);
        // Small delay between notifications
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    } catch (error) {
      console.error('Error checking due reviews:', error);
    }
  }

  /**
   * Start the periodic check for due reviews
   * @param {number} intervalMs - Check interval in milliseconds (default: 5 minutes)
   */
  function startPeriodicCheck(intervalMs = 5 * 60 * 1000) {
    // Stop any existing interval
    stopPeriodicCheck();

    // Check immediately
    checkDueReviews();

    // Then check periodically
    checkInterval = setInterval(checkDueReviews, intervalMs);
  }

  /**
   * Stop the periodic check
   */
  function stopPeriodicCheck() {
    if (checkInterval) {
      clearInterval(checkInterval);
      checkInterval = null;
    }
  }

  /**
   * Schedule a notification for a specific time
   * Note: Due to browser limitations, this uses setTimeout which only works while the page is open
   * @param {Object} word - The word to schedule notification for
   * @param {number} timestamp - When to show the notification
   */
  function scheduleNotification(word, timestamp) {
    const delay = timestamp - Date.now();

    if (delay <= 0) {
      // Already due, show immediately
      showNotification(word);
      return;
    }

    // Schedule for later (only works while page is open)
    setTimeout(() => {
      showNotification(word);
    }, delay);
  }

  /**
   * Get notification status info for display
   * @returns {Object}
   */
  async function getStatusInfo() {
    const permission = getPermissionStatus();
    const settings = await VocabDB.getAllSettings();
    const dueWords = await VocabDB.getDueWords();

    checkDailyReset();

    return {
      supported: isSupported(),
      permission,
      enabled: settings.notificationsEnabled,
      dailyLimit: settings.dailyReviewLimit,
      sentToday: notificationCount,
      remaining: Math.max(0, settings.dailyReviewLimit - notificationCount),
      dueCount: dueWords.length,
      inQuietHours: isQuietHours(settings.quietHoursStart, settings.quietHoursEnd)
    };
  }

  /**
   * Format time until next review
   * @param {number} timestamp - The next review timestamp
   * @returns {string} - Human readable time
   */
  function formatTimeUntil(timestamp) {
    if (!timestamp) {
      return 'N/A';
    }

    const now = Date.now();
    const diff = timestamp - now;

    if (diff <= 0) {
      return 'Due now';
    }

    const minutes = Math.floor(diff / (60 * 1000));
    const hours = Math.floor(diff / (60 * 60 * 1000));
    const days = Math.floor(diff / (24 * 60 * 60 * 1000));

    if (days > 0) {
      return days === 1 ? '1 day' : `${days} days`;
    }
    if (hours > 0) {
      return hours === 1 ? '1 hour' : `${hours} hours`;
    }
    if (minutes > 0) {
      return minutes === 1 ? '1 minute' : `${minutes} minutes`;
    }
    return 'Less than a minute';
  }

  /**
   * Format a date for display
   * @param {number} timestamp - The timestamp to format
   * @returns {string} - Formatted date string
   */
  function formatDate(timestamp) {
    if (!timestamp) {
      return 'N/A';
    }

    const date = new Date(timestamp);
    const now = new Date();

    // Check if it's today
    if (date.toDateString() === now.toDateString()) {
      return `Today at ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    }

    // Check if it's tomorrow
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    if (date.toDateString() === tomorrow.toDateString()) {
      return `Tomorrow at ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    }

    // Otherwise show full date
    return date.toLocaleDateString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  // Public API
  return {
    isSupported,
    getPermissionStatus,
    requestPermission,
    showNotification,
    checkDueReviews,
    startPeriodicCheck,
    stopPeriodicCheck,
    scheduleNotification,
    getStatusInfo,
    formatTimeUntil,
    formatDate,
    isQuietHours
  };
})();
