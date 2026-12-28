const KEY = 'nalvia_first_question';

/** A question typed on the home page waits here until the visitor has signed in */
export const saveDraft = (text: string) => sessionStorage.setItem(KEY, text);

export const takeDraft = () => {
  const text = sessionStorage.getItem(KEY) ?? '';
  sessionStorage.removeItem(KEY);
  return text;
};
