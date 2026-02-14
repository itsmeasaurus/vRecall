/**
 * vRecall - Dictionary API Module
 * Handles integration with Free Dictionary API
 */

const DictionaryAPI = (function() {
  const BASE_URL = 'https://api.dictionaryapi.dev/api/v2/entries/en';

  /**
   * Fetch word definition from the Free Dictionary API
   * @param {string} word - The word to look up
   * @returns {Promise<Object>} - Parsed word data
   */
  async function lookupWord(word) {
    const cleanWord = word.toLowerCase().trim();

    if (!cleanWord) {
      throw new Error('Please enter a word');
    }

    try {
      const response = await fetch(`${BASE_URL}/${encodeURIComponent(cleanWord)}`);

      if (!response.ok) {
        if (response.status === 404) {
          throw new Error('WORD_NOT_FOUND');
        }
        throw new Error('API_ERROR');
      }

      const data = await response.json();
      return parseAPIResponse(data, cleanWord);

    } catch (error) {
      if (error.message === 'WORD_NOT_FOUND') {
        throw error;
      }
      if (error.message === 'API_ERROR') {
        throw error;
      }
      // Network error
      throw new Error('NETWORK_ERROR');
    }
  }

  /**
   * Parse the API response into a clean format
   * @param {Array} data - Raw API response
   * @param {string} word - The searched word
   * @returns {Object} - Parsed word data
   */
  function parseAPIResponse(data, word) {
    if (!data || !data.length) {
      throw new Error('WORD_NOT_FOUND');
    }

    const entry = data[0];
    const result = {
      word: entry.word || word,
      phonetic: extractPhonetic(entry),
      partOfSpeech: '',
      definition: '',
      examples: []
    };

    // Find the best definition and examples
    if (entry.meanings && entry.meanings.length > 0) {
      const meaning = entry.meanings[0];
      result.partOfSpeech = meaning.partOfSpeech || '';

      if (meaning.definitions && meaning.definitions.length > 0) {
        // Get primary definition
        result.definition = meaning.definitions[0].definition || '';

        // Collect examples from all definitions
        meaning.definitions.forEach(def => {
          if (def.example) {
            result.examples.push(def.example);
          }
        });

        // Also check other meanings for examples if we don't have enough
        if (result.examples.length < 2 && entry.meanings.length > 1) {
          entry.meanings.slice(1).forEach(m => {
            m.definitions.forEach(def => {
              if (def.example && result.examples.length < 3) {
                result.examples.push(def.example);
              }
            });
          });
        }
      }
    }

    // Ensure we have at least a definition
    if (!result.definition) {
      throw new Error('WORD_NOT_FOUND');
    }

    return result;
  }

  /**
   * Extract phonetic pronunciation from the entry
   * @param {Object} entry - API entry object
   * @returns {string} - Phonetic pronunciation
   */
  function extractPhonetic(entry) {
    // Try direct phonetic field first
    if (entry.phonetic) {
      return entry.phonetic;
    }

    // Try phonetics array
    if (entry.phonetics && entry.phonetics.length > 0) {
      // Find the first phonetic with text
      const withText = entry.phonetics.find(p => p.text);
      if (withText) {
        return withText.text;
      }
    }

    return '';
  }

  /**
   * Get all meanings and definitions for a word
   * @param {string} word - The word to look up
   * @returns {Promise<Object>} - Full word data with all meanings
   */
  async function getFullDefinition(word) {
    const cleanWord = word.toLowerCase().trim();

    if (!cleanWord) {
      throw new Error('Please enter a word');
    }

    try {
      const response = await fetch(`${BASE_URL}/${encodeURIComponent(cleanWord)}`);

      if (!response.ok) {
        if (response.status === 404) {
          throw new Error('WORD_NOT_FOUND');
        }
        throw new Error('API_ERROR');
      }

      const data = await response.json();
      return parseFullResponse(data);

    } catch (error) {
      if (error.message === 'WORD_NOT_FOUND' || error.message === 'API_ERROR') {
        throw error;
      }
      throw new Error('NETWORK_ERROR');
    }
  }

  /**
   * Parse full API response with all meanings
   * @param {Array} data - Raw API response
   * @returns {Object} - Full parsed word data
   */
  function parseFullResponse(data) {
    if (!data || !data.length) {
      throw new Error('WORD_NOT_FOUND');
    }

    const entry = data[0];
    const result = {
      word: entry.word,
      phonetic: extractPhonetic(entry),
      meanings: []
    };

    if (entry.meanings) {
      entry.meanings.forEach(meaning => {
        const meaningData = {
          partOfSpeech: meaning.partOfSpeech || '',
          definitions: []
        };

        if (meaning.definitions) {
          meaning.definitions.forEach(def => {
            meaningData.definitions.push({
              definition: def.definition || '',
              example: def.example || null,
              synonyms: def.synonyms || [],
              antonyms: def.antonyms || []
            });
          });
        }

        if (meaningData.definitions.length > 0) {
          result.meanings.push(meaningData);
        }
      });
    }

    return result;
  }

  /**
   * Get error message for display
   * @param {Error} error - The error object
   * @returns {Object} - Error title and message
   */
  function getErrorMessage(error) {
    switch (error.message) {
      case 'WORD_NOT_FOUND':
        return {
          title: 'Word Not Found',
          message: 'This word was not found in the dictionary. Would you like to add a custom definition?'
        };
      case 'NETWORK_ERROR':
        return {
          title: 'Connection Error',
          message: 'Unable to connect to the dictionary. Please check your internet connection and try again.'
        };
      case 'API_ERROR':
        return {
          title: 'Service Unavailable',
          message: 'The dictionary service is temporarily unavailable. Would you like to add a custom definition?'
        };
      default:
        return {
          title: 'Error',
          message: error.message || 'An unexpected error occurred. Please try again.'
        };
    }
  }

  // Public API
  return {
    lookupWord,
    getFullDefinition,
    getErrorMessage
  };
})();
