// Registers read actions over site-content.json, a snapshot of the public ToneAge pages.
// This is the ToneAge Agent companion assistant, which cannot run on the ToneAge site's own
// origin, so it answers from the snapshot and links visitors back to the live pages.
// List "search_site_content" and "get_site_records" in the manifest's actions.agentTools.

/**
 * Answers questions from a saved snapshot of the public ToneAge website.
 *
 * The snapshot is a same-origin JSON file, so no CORS is needed. Results carry the
 * source URL and crawl date, so the agent can cite them and warn that they may be stale.
 */
export class ContentActions {
  /**
   * How many of the best matching pages come back with their full text. The rest come
   * back with an excerpt only, so one search stays small enough for the model's context.
   * The snapshot has four pages; three full texts (under 15 KB together) let the agent
   * answer from the pages themselves, not only from the window around a query word.
   */
  static FULL_TEXT_RESULTS = 3;

  /**
   * Common English words that carry no topic in a search. Without them, "the", "what" or
   * "is" would rank long pages first just because they repeat those words most.
   */
  static STOPWORDS = new Set([
    "a", "about", "all", "also", "am", "an", "and", "any", "are", "aren", "as", "at",
    "be", "been", "being", "but", "by", "can", "could", "couldn", "did", "didn", "do",
    "does", "doesn", "don", "for", "from", "get", "got", "had", "hadn", "has", "hasn",
    "have", "haven", "he", "her", "here", "him", "his", "how", "i", "if", "in", "into",
    "is", "isn", "it", "its", "just", "like", "many", "may", "me", "might", "more",
    "most", "much", "must", "my", "no", "not", "of", "on", "or", "our", "please", "really",
    "she", "should", "shouldn", "so", "some", "tell", "than", "thank", "thanks", "that",
    "the", "their", "them", "then", "there", "these", "they", "this", "those", "to",
    "too", "use", "used", "using", "very", "was", "wasn", "we", "were", "weren", "what",
    "when", "where", "whether", "which", "who", "why", "will", "with", "won", "would",
    "wouldn", "yes", "you", "your", "yours",
  ]);

  /**
   * Register the search and records actions.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   * :return: A promise that resolves when both actions are registered.
   */
  static async registerActions(actions) {
    const snapshot = await ContentActions.load();
    actions.register(ContentActions.searchAction());
    actions.register(ContentActions.recordsAction(Object.keys(snapshot.records || {})));
  }

  /**
   * Use a snapshot already in memory, for tests under Node, which cannot fetch file URLs.
   *
   * :param snapshot: The parsed site-content.json.
   */
  static useSnapshot(snapshot) {
    ContentActions.snapshot = Promise.resolve(snapshot);
  }

  /**
   * Load the snapshot once and reuse it.
   *
   * :return: A promise for the parsed site-content.json.
   */
  static load() {
    if (!ContentActions.snapshot) {
      ContentActions.snapshot = ContentActions.fetchSnapshot();
    }
    return ContentActions.snapshot;
  }

  /**
   * Fetch site-content.json from beside this module.
   *
   * :return: The parsed snapshot.
   * :raises Error: When the file cannot be loaded.
   */
  static async fetchSnapshot() {
    const response = await fetch(new URL("./site-content.json", import.meta.url), { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`site-content.json is unavailable: HTTP ${response.status}.`);
    }
    return response.json();
  }

  /**
   * Describe the keyword search action.
   *
   * :return: The action definition.
   */
  static searchAction() {
    return {
      name: "search_site_content",
      description: "Search the saved snapshot of ToneAge's public pages. Call it before answering a question about ToneAge unless website_get_site_records has the answer. Returns the best matching pages with title, URL, a text excerpt and, for the top matches, the page's full text, plus the snapshot date. Facts come only from the snapshot: the live pages may have changed since 2026-12-22. Give the visitor the source link from the result.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["query"],
        properties: {
          query: {
            type: "string",
            minLength: 1,
            maxLength: 200,
            description: "Words to search for, from the visitor's question. Include the key terms, such as “60/60 rule”, “hearing age 40s”, “privacy AdMob” or “why high frequencies go first”.",
          },
          limit: {
            type: "integer",
            minimum: 1,
            maximum: 10,
            description: "How many pages to return. Leave out for 5.",
          },
        },
      },
      execute: ContentActions.search,
    };
  }

  /**
   * Describe the structured records action.
   *
   * :param collections: The record collection names in the snapshot.
   * :return: The action definition.
   */
  static recordsAction(collections) {
    return {
      name: "get_site_records",
      description: "Read structured records from the ToneAge snapshot. Collections: test_tones (the seven test tones), test_age_bands (what the test shows for each highest tone heard), age_by_age_guide (the rough typical range by age), faqs, test_tips, hearing_factors, protection_tips, volume_checklist, warning_signs, disclaimers and guides (the ToneAge pages). Call it for questions about those, and for “I heard 16,000 Hz” or “I didn't hear anything” questions: read test_age_bands and explain the matching band, with the caveat that it is a rough, fun estimate. Give a collection, and optionally one record id from an earlier result.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["collection"],
        properties: {
          collection: {
            type: "string",
            enum: collections.length ? collections : ["none"],
            description: "Which collection of records to read.",
          },
          id: {
            type: "string",
            maxLength: 200,
            description: "One record id from an earlier result. Leave out for the whole collection, up to 50 records.",
          },
        },
      },
      execute: ContentActions.records,
    };
  }

  /**
   * Score every page against the query words and return the best matches.
   *
   * :param args: The validated arguments with query and optional limit.
   * :return: The snapshot source, date and matching pages.
   */
  static async search(args) {
    const snapshot = await ContentActions.load();
    const words = ContentActions.words(args.query);
    const pages = snapshot.pages || [];
    const weights = ContentActions.weights(pages, words);
    const matches = [];
    for (const page of pages) {
      const score = ContentActions.score(page, words, weights);
      if (score > 0) {
        matches.push({
          url: page.url,
          title: page.title,
          score: score,
          excerpt: ContentActions.excerpt(page.text || "", words),
          text: page.text || "",
        });
      }
    }
    matches.sort(ContentActions.byScore);
    const results = [];
    for (const match of matches.slice(0, args.limit || 5)) {
      const result = {
        url: match.url,
        title: match.title,
        score: match.score,
        excerpt: match.excerpt,
      };
      if (results.length < ContentActions.FULL_TEXT_RESULTS) {
        result.text = match.text;
      }
      results.push(result);
    }
    return {
      source: snapshot.source,
      fetchedAt: snapshot.fetchedAt,
      results: results,
    };
  }

  /**
   * Return one collection's records, or one record by id.
   *
   * :param args: The validated arguments with collection and optional id.
   * :return: The snapshot source, date and records.
   */
  static async records(args) {
    const snapshot = await ContentActions.load();
    const all = (snapshot.records || {})[args.collection] || [];
    const selected = [];
    for (const record of all) {
      if (args.id === undefined || record.id === args.id) {
        selected.push(record);
      }
    }
    // Tool results are limited to 64 KB, so cap large collections.
    return {
      source: snapshot.source,
      fetchedAt: snapshot.fetchedAt,
      collection: args.collection,
      truncated: selected.length > 50,
      records: selected.slice(0, 50),
    };
  }

  /**
   * Split a query into lowercase content words of two or more characters, dropping
   * common words and normalising simple plurals and -ing forms. If every word is a
   * common word, keep them all rather than searching for nothing.
   *
   * :param query: The search text.
   * :return: The words.
   */
  static words(query) {
    const all = [];
    for (const token of String(query).toLowerCase().split(/[^\p{L}\p{N}]+/u)) {
      if (token.length > 1) {
        all.push(ContentActions.normalize(token));
      }
    }
    const words = [];
    for (const word of all) {
      if (!ContentActions.STOPWORDS.has(word) && !words.includes(word)) {
        words.push(word);
      }
    }
    return words.length ? words : [...new Set(all)];
  }

  /**
   * Normalise a word a little, so "tones" finds "tone", "frequencies" finds "frequency"
   * and "protecting" finds "protect".
   *
   * :param word: One lowercase word or number.
   * :return: The normalised word.
   */
  static normalize(word) {
    let result = word;
    if (result.length > 4 && result.endsWith("ies")) {
      result = `${result.slice(0, -3)}y`;
    } else if (result.length > 5 && result.endsWith("ing")) {
      result = result.slice(0, -3);
      if (result.length > 2 && result.at(-1) === result.at(-2)) {
        result = result.slice(0, -1);
      }
    } else if (result.length > 3 && result.endsWith("s") && !result.endsWith("ss")) {
      result = result.slice(0, -1);
    }
    return result;
  }

  /**
   * Count each word in a text, after normalising it.
   *
   * :param text: The text to count.
   * :return: A map of word to count.
   */
  static counts(text) {
    const counts = new Map();
    for (const token of String(text || "").toLowerCase().split(/[^\p{L}\p{N}]+/u)) {
      if (token.length < 2) {
        continue;
      }
      const word = ContentActions.normalize(token);
      counts.set(word, (counts.get(word) || 0) + 1);
    }
    return counts;
  }

  /**
   * Weight each query word by how rare it is across the snapshot's pages, so "cochlea"
   * counts for more than "hearing".
   *
   * :param pages: The snapshot's pages.
   * :param words: The query words.
   * :return: A map of word to weight.
   */
  static weights(pages, words) {
    const pageCounts = [];
    for (const page of pages) {
      const combined = `${page.title || ""} ${page.text || ""}`;
      pageCounts.push(ContentActions.counts(combined));
    }
    const weights = new Map();
    for (const word of words) {
      let documents = 0;
      for (const counts of pageCounts) {
        if (counts.has(word)) {
          documents += 1;
        }
      }
      weights.set(word, 1 + Math.log((pages.length + 1) / (documents + 0.5)));
    }
    return weights;
  }

  /**
   * Score a page against the query words. Title words count for much more than text
   * words, and a word's count in the text is damped so a long page does not win just by
   * repeating it. The snapshot has four or five pages, so an exact word match is the
   * signal that matters.
   *
   * :param page: A snapshot page with title and text.
   * :param words: The query words.
   * :param weights: The word weights from weights(), when given.
   * :return: The score; 0 means no match.
   */
  static score(page, words, weights = null) {
    const titleCounts = ContentActions.counts(page.title || "");
    const textCounts = ContentActions.counts(page.text || "");
    let score = 0;
    for (const word of words) {
      const inTitle = titleCounts.get(word) || 0;
      const inText = textCounts.get(word) || 0;
      if (!inTitle && !inText) {
        continue;
      }
      const weight = weights?.get(word) ?? 1;
      // Damp repeated text matches: 1, then 2, 2.6, 3, ... instead of 1, 2, 3, 4, ...
      const textScore = inText ? 1 + Math.log2(inText) : 0;
      score += weight * (4 * inTitle + textScore);
    }
    return score;
  }

  /**
   * Return the best window of page text for the query words: the window that holds the
   * most different query words, so the excerpt is about what was asked, not about the
   * first common word.
   *
   * :param text: The page text.
   * :param words: The query words.
   * :return: The excerpt.
   */
  static excerpt(text, words) {
    const length = 700;
    const lower = text.toLowerCase();
    const starts = [0];
    for (const word of words) {
      let index = lower.indexOf(word);
      while (index >= 0) {
        starts.push(Math.max(0, index - 150));
        index = lower.indexOf(word, index + 1);
      }
    }
    let bestStart = 0;
    let bestScore = -1;
    for (const start of starts) {
      const window = lower.slice(start, start + length);
      let score = 0;
      for (const word of words) {
        if (window.includes(word)) {
          score += 1;
        }
      }
      if (score > bestScore) {
        bestScore = score;
        bestStart = start;
      }
    }
    return text.slice(bestStart, Math.min(text.length, bestStart + length)).trim();
  }

  /**
   * Sort matches by score, highest first.
   *
   * :param left: One match.
   * :param right: Another match.
   * :return: A negative number when left should come first.
   */
  static byScore(left, right) {
    return right.score - left.score;
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = ContentActions.registerActions;
