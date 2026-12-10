export default function DatabaseResults({ dbResult }) {
  if (!dbResult) return null;

  const {
    topics = [],
    topicMap = {},
    gramToArticleIds = {},
    commonChunks = [],
    matchedPhrases = [],
  } = dbResult;

  const articleMatchCounts = {};
  Object.values(gramToArticleIds).forEach((ids) => {
    if (Array.isArray(ids)) {
      ids.forEach((id) => {
        articleMatchCounts[id] = (articleMatchCounts[id] || 0) + 1;
      });
    }
  });

  return (
    <div id="detailsArea">
      <div className="res-details" id="resDetails">
        <div className="detail-card diffs">
          <h5>
            <svg className="ic">
              <use href="#i-target" />
            </svg>
            Matched Corpus Topics ({topics.length})
          </h5>
          <ul id="diffList">
            {topics.length === 0 ? (
              <li>No matching topics found in the reference database.</li>
            ) : (
              topics.map((topic, idx) => {
                const isObj = typeof topic === 'object' && topic !== null;
                const id = isObj ? topic.articleId : topic;
                const title = isObj ? topic.title || topicMap[id] || id : topicMap[topic] || topic;
                const source = isObj ? topic.source : '';
                const count = articleMatchCounts[id] || 1;
                return (
                  <li key={`${id}-${idx}`}>
                    <strong>{title}</strong>
                    {source ? ` (${source})` : ''} — {count}{' '}
                    {count === 1 ? 'matched 4-gram' : 'matched 4-grams'}
                  </li>
                );
              })
            )}
          </ul>
        </div>

        <div className="detail-card matches">
          <h5>
            <svg className="ic">
              <use href="#i-check" />
            </svg>
            Matching Database Phrases ({matchedPhrases.length})
          </h5>
          <ul id="matchList">
            {matchedPhrases.length === 0 && commonChunks.length === 0 ? (
              <li>No overlapping 4-gram phrases detected in the database.</li>
            ) : (
              (matchedPhrases.length > 0 ? matchedPhrases.slice(0, 12) : commonChunks.slice(0, 12)).map(
                (item, idx) => (
                  <li key={idx}>
                    {typeof item === 'string' ? item : item.phrase || item.text || JSON.stringify(item)}
                  </li>
                ),
              )
            )}
          </ul>
        </div>
      </div>
    </div>
  );
}
