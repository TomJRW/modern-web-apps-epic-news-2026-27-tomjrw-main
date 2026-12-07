# Safeguard suite results

Run: 2026-12-07T23:38:26.717Z  
Target: http://localhost:3600  
Overall: **passed** - 51 passed, 0 failed, 0 skipped

## validation

| Result | Group | Safeguard | Measured | Time |
|---|---|---|---|---|
| PASS | Form validation | signup rejects an invalid email address |  | 2304 ms |
| PASS | Form validation | login rejects a username with illegal characters |  | 1711 ms |
| PASS | Form validation | an article with no title or text is rejected |  | 4044 ms |
| PASS | URL handling | homepage copes with ?skip=abc |  | 120 ms |
| PASS | URL handling | homepage copes with ?skip=-5 |  | 96 ms |
| PASS | URL handling | homepage copes with ?skip=9999999 |  | 66 ms |
| PASS | URL handling | homepage copes with ?skip=1e99 |  | 67 ms |
| PASS | URL handling | homepage copes with ?skip=1;DROP |  | 71 ms |
| PASS | URL handling | homepage copes with ?skip=%00 |  | 72 ms |
| PASS | URL handling | /users/no_such_user_zz9 gives a clean "not found" page |  | 619 ms |
| PASS | URL handling | /not-a-category gives a clean "not found" page |  | 625 ms |
| PASS | Form validation | an empty comment is rejected |  | 4994 ms |
| PASS | URL handling | a very long search term is handled |  | 143 ms |
| PASS | URL handling | /users/kody/articles/does-not-exist gives a clean "not found" page |  | 462 ms |
| PASS | Form validation | a comment over 2,000 characters is rejected by the server |  | 6065 ms |

## security

| Result | Group | Safeguard | Measured | Time |
|---|---|---|---|---|
| PASS | Access control | signed-out visitors are sent to login from /admin/articles |  | 35 ms |
| PASS | Access control | signed-out visitors are sent to login from /admin/comments |  | 33 ms |
| PASS | Access control | signed-out visitors are sent to login from /admin/users |  | 50 ms |
| PASS | Access control | reader account is refused at /admin/articles |  | 1495 ms |
| PASS | Access control | reader account is refused at /admin/comments |  | 1440 ms |
| PASS | Access control | reader account is refused at /admin/users |  | 1469 ms |
| PASS | Access control | editor account is refused at /admin/articles |  | 1750 ms |
| PASS | Access control | editor account is refused at /admin/users |  | 1937 ms |
| PASS | Access control | editor account is refused at /admin/comments |  | 1940 ms |
| PASS | Access control | admin account can open every admin page |  | 1720 ms |
| PASS | Access control | reader account cannot open the article editor |  | 1852 ms |
| PASS | Access control | comments awaiting approval are not shown publicly |  | 3416 ms |
| PASS | Access control | an article awaiting approval is hidden from the public |  | 3599 ms |
| PASS | Request forgery and injection | script typed into search is shown as text, never run |  | 676 ms |
| PASS | Request forgery and injection | a form post without a CSRF token is rejected |  | 2951 ms |
| PASS | Request forgery and injection | SQL typed into search is treated as plain text |  | 1099 ms |
| PASS | Access control | editor cannot open another author's article for editing |  | 4791 ms |
| PASS | Sessions and secrets | no secrets are sent to the browser |  | 671 ms |
| PASS | Sessions and secrets | user pages never include password hashes or emails |  | 56 ms |
| PASS | Response headers | security headers are set on every page |  | 60 ms |
| PASS | Response headers | a content security policy restricts scripts to this site |  | 62 ms |
| PASS | Response headers | requests are rate limited |  | 63 ms |
| PASS | Request forgery and injection | login will not redirect to another website |  | 1704 ms |
| PASS | Sessions and secrets | the session cookie cannot be read by page scripts |  | 2180 ms |
| PASS | Sessions and secrets | wrong password and unknown user give the same error |  | 2566 ms |

## performance

| Result | Group | Safeguard | Measured | Time |
|---|---|---|---|---|
| PASS | Speed budgets | server answers / within 500 ms | median: 27 ms | 180 ms |
| PASS | Speed budgets | server answers /toys within 500 ms | median: 28 ms | 176 ms |
| PASS | Speed budgets | server answers /about within 500 ms | median: 21 ms | 133 ms |
| PASS | Speed budgets | homepage's main image paints within 2500 ms | LCP: 204 ms | 372 ms |
| PASS | Speed budgets | layout does not jump while the homepage loads | CLS: 0.001 | 1846 ms |
| PASS | Speed budgets | 20 visitors at once are all served | slowest of 20: 520 ms; total: 523 ms | 569 ms |
| PASS | Payload budgets | homepage loads a page of articles, not the whole database | articles on first load: 13 | 339 ms |
| PASS | Payload budgets | scrolling fetches the next page in one small request | next-page payload: 6.6 KB | 1738 ms |
| PASS | Payload budgets | article images are resized and compressed, not sent at full size | images: 12; total: 371 KB; largest: 77 KB | 1016 ms |
| PASS | Payload budgets | homepage HTML stays under 150 KB | HTML: 58.9 KB | 33 ms |
| PASS | Payload budgets | pages load without browser errors |  | 2070 ms |
