# Safeguard suite results

Run: 2026-12-07T23:42:52.519Z  
Target: http://localhost:3600  
Overall: **passed** - 64 passed, 0 failed, 0 skipped

## seo

| Result | Group | Safeguard | Measured | Time |
|---|---|---|---|---|
| PASS | Search engine basics | / has a title, description, canonical link and one main heading |  | 1147 ms |
| PASS | Search engine basics | /toys has a title, description, canonical link and one main heading |  | 1152 ms |
| PASS | Search engine basics | /games has a title, description, canonical link and one main heading |  | 1152 ms |
| PASS | Search engine basics | /media has a title, description, canonical link and one main heading |  | 1154 ms |
| PASS | Search engine basics | /support has a title, description, canonical link and one main heading |  | 777 ms |
| PASS | Search engine basics | /about has a title, description, canonical link and one main heading |  | 901 ms |
| PASS | Search engine basics | an article has link-preview tags and structured data |  | 1647 ms |
| PASS | Search engine basics | search results and login are kept out of search engines |  | 2160 ms |
| PASS | Search engine basics | pages have unique titles and descriptions |  | 3075 ms |
| PASS | Search engine basics | the sitemap lists published articles and nothing private |  | 1441 ms |
| PASS | Search engine basics | robots.txt blocks admin and account pages |  | 116 ms |
| PASS | Search engine basics | every image has alt text |  | 2431 ms |
| PASS | Search engine basics | the homepage's main image is loaded first, not lazily |  | 532 ms |

## validation

| Result | Group | Safeguard | Measured | Time |
|---|---|---|---|---|
| PASS | Form validation | signup rejects an invalid email address |  | 1606 ms |
| PASS | Form validation | an article with no title or text is rejected |  | 3669 ms |
| PASS | URL handling | homepage copes with ?skip=abc |  | 139 ms |
| PASS | Form validation | login rejects a username with illegal characters |  | 1823 ms |
| PASS | Form validation | an empty comment is rejected |  | 3988 ms |
| PASS | URL handling | homepage copes with ?skip=-5 |  | 156 ms |
| PASS | URL handling | homepage copes with ?skip=9999999 |  | 68 ms |
| PASS | URL handling | homepage copes with ?skip=1e99 |  | 138 ms |
| PASS | URL handling | homepage copes with ?skip=%00 |  | 110 ms |
| PASS | URL handling | homepage copes with ?skip=1;DROP |  | 108 ms |
| PASS | URL handling | /not-a-category gives a clean "not found" page |  | 524 ms |
| PASS | URL handling | a very long search term is handled |  | 100 ms |
| PASS | URL handling | /users/kody/articles/does-not-exist gives a clean "not found" page |  | 614 ms |
| PASS | URL handling | /users/no_such_user_zz9 gives a clean "not found" page |  | 648 ms |
| PASS | Form validation | a comment over 2,000 characters is rejected by the server |  | 4903 ms |

## security

| Result | Group | Safeguard | Measured | Time |
|---|---|---|---|---|
| PASS | Access control | signed-out visitors are sent to login from /admin/articles |  | 34 ms |
| PASS | Access control | signed-out visitors are sent to login from /admin/comments |  | 27 ms |
| PASS | Access control | signed-out visitors are sent to login from /admin/users |  | 39 ms |
| PASS | Access control | reader account is refused at /admin/comments |  | 1583 ms |
| PASS | Access control | editor account is refused at /admin/articles |  | 1951 ms |
| PASS | Access control | reader account is refused at /admin/articles |  | 1799 ms |
| PASS | Access control | reader account is refused at /admin/users |  | 1966 ms |
| PASS | Access control | editor account is refused at /admin/comments |  | 1588 ms |
| PASS | Access control | editor account is refused at /admin/users |  | 1807 ms |
| PASS | Access control | reader account cannot open the article editor |  | 1806 ms |
| PASS | Access control | admin account can open every admin page |  | 1876 ms |
| PASS | Request forgery and injection | a form post without a CSRF token is rejected |  | 2477 ms |
| PASS | Access control | an article awaiting approval is hidden from the public |  | 2581 ms |
| PASS | Access control | comments awaiting approval are not shown publicly |  | 2971 ms |
| PASS | Request forgery and injection | script typed into search is shown as text, never run |  | 623 ms |
| PASS | Access control | editor cannot open another author's article for editing |  | 4090 ms |
| PASS | Request forgery and injection | SQL typed into search is treated as plain text |  | 1106 ms |
| PASS | Sessions and secrets | no secrets are sent to the browser |  | 586 ms |
| PASS | Sessions and secrets | user pages never include password hashes or emails |  | 53 ms |
| PASS | Response headers | security headers are set on every page |  | 57 ms |
| PASS | Response headers | a content security policy restricts scripts to this site |  | 167 ms |
| PASS | Request forgery and injection | login will not redirect to another website |  | 1603 ms |
| PASS | Response headers | requests are rate limited |  | 58 ms |
| PASS | Sessions and secrets | the session cookie cannot be read by page scripts |  | 2038 ms |
| PASS | Sessions and secrets | wrong password and unknown user give the same error |  | 2572 ms |

## performance

| Result | Group | Safeguard | Measured | Time |
|---|---|---|---|---|
| PASS | Speed budgets | server answers / within 500 ms | median: 33 ms | 217 ms |
| PASS | Speed budgets | server answers /toys within 500 ms | median: 33 ms | 202 ms |
| PASS | Speed budgets | server answers /about within 500 ms | median: 25 ms | 154 ms |
| PASS | Speed budgets | homepage's main image paints within 2500 ms | LCP: 216 ms | 372 ms |
| PASS | Speed budgets | layout does not jump while the homepage loads | CLS: 0.001 | 1832 ms |
| PASS | Speed budgets | 20 visitors at once are all served | slowest of 20: 507 ms; total: 511 ms | 556 ms |
| PASS | Payload budgets | homepage loads a page of articles, not the whole database | articles on first load: 13 | 355 ms |
| PASS | Payload budgets | scrolling fetches the next page in one small request | next-page payload: 3.8 KB | 1721 ms |
| PASS | Payload budgets | article images are resized and compressed, not sent at full size | images: 12; total: 371 KB; largest: 77 KB | 859 ms |
| PASS | Payload budgets | homepage HTML stays under 150 KB | HTML: 54.8 KB | 32 ms |
| PASS | Payload budgets | pages load without browser errors |  | 1980 ms |
