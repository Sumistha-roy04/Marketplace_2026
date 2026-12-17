// Smart search endpoints. Inputs are validated here; the parsing lives in services/.
import { asyncHandler } from '../utils/asyncHandler.js';
import { aiEnabled, parseSearchIntent } from '../services/aiService.js';

const fail = (message, status = 400) => {
  const error = new Error(message);
  error.status = status;
  throw error;
};

export const MAX_QUERY_LENGTH = 200;

export const getAIStatus = (req, res) => {
  // Smart search is always available (rules without a key); `ai` says whether the LLM is used
  res.json({ success: true, enabled: true, ai: aiEnabled() });
};

// "cheap road bike under 10k in pune" -> { keywords, category, maxPrice, location, sort, summary }
export const searchIntent = asyncHandler(async (req, res) => {
  const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
  if (!query) fail('Search text is required');
  if (query.length > MAX_QUERY_LENGTH) fail(`Search text cannot exceed ${MAX_QUERY_LENGTH} characters`);

  const intent = await parseSearchIntent(query);
  res.json({ success: true, intent });
});
