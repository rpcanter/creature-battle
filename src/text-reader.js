import texts from './data/texts.json';
import './text-reader.css';

function renderTexts(entries) {
  const list = document.getElementById('textList');
  list.replaceChildren();
  if (!entries.length) list.textContent = 'No texts yet.';
  for (const {title, body} of entries) {
    const article = document.createElement('article');
    if (title) {
      const heading = document.createElement('h3');
      heading.textContent = title;
      article.append(heading);
    }
    const paragraph = document.createElement('p');
    paragraph.textContent = body;
    article.append(paragraph);
    list.append(article);
  }
}

renderTexts(texts);
document.getElementById('openTexts').onclick = () => document.getElementById('textsDialog').showModal();

// Refresh just the messages when the editor saves, keeping the current game running.
if (import.meta.hot) {
  import.meta.hot.accept('./data/texts.json', updated => {
    if (updated) renderTexts(updated.default);
  });
}
