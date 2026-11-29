/** Keep user-authored labels as literal data when a host performs macro
 * substitution on extension prompts. Stored names and UI labels stay intact.
 * Escape single delimiters too, so truncation/concatenation cannot form a macro.
 * @param {string} text */
export const promptDataText=text=>text.replace(/[{}<>]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
