# Image formats and text roles (draft, from the team's examples)

Sizes and layout come from the team's example folder.

## Text roles

| Role | Example | Font | Colour | Source |
| --- | --- | --- | --- | --- |
| recipe title | CHOCOLATE FUDGE CAKE | Lovelo, caps | white (tiktok box: #585564) | `projects/<recipe>/draft/draft.json` title, else asked |
| category line | Desserts Recipe | Ms Madi (script), between two white 298x3 lines | white | recipe category + "Recipe" |
| website | COOKITREALGOOD.COM | Khula, bold, caps | white | fixed |
| ingredient label | Plain Flour | Gabriola, on a white rounded box (`ingredient-label.svg`, 286x83, radius 20) | black | `projects/<recipe>/draft/draft.json` recipe.ingredients |
| tiktok line | 30 SECONDS RECIPE WITH + logo | Lovelo | #585564 | "<N> SECONDS RECIPE WITH", N asked, default 30 |
| tiktok script line | Chocolate (first line of the box) | Ms Madi (script) | #585564 | first word of the title |
| tiktok recipe name | FUDGE CAKE (second line) | Lovelo, caps | #585564 | rest of the title |

Logo: `assets/logo/cirg-logo.svg` (199x100, orange #EA661B and black).

## Outputs

| Role | Size | Overlay pattern | Gradient (#585564) |
| --- | --- | --- | --- |
| pinterest | 1000x1500 | `patterns/pinterest.svg`: title, category line, website | top 426 at 90%, bottom 330 at 75% |
| pinterest-hidden | 1080x1080 | `patterns/pinterest-hidden.svg`: website only | bottom 160 at 75% |
| story | 1080x1920 | `patterns/story.svg`: title, category line | top 495 at 90% |
| instagram-post | 1080x1080 | none | none |
| tiktok-cover | 1080x1920 | `patterns/tiktok-cover.svg`: 833x551 white 85% box centred, text and logo | none |
| featured | 1024x683 | none | none |
| ingredient | 1922x1281 | `patterns/ingredient-label.svg` per ingredient | none |
| cover | 720x960 | `patterns/cover.svg`: two-line title, category line, website | top 300 at 90%, bottom 130 at 75% |

Photo types: close-up (pinterest, pinterest-hidden, story, instagram-post, cover), wide shot (tiktok-cover), side view (featured), flat lay (ingredient).

## Layout notes

- Title lines are Lovelo 120 px on pinterest and story, 74 px on cover; baselines were measured from the team's chocolate fudge cake examples.
- The category line is Ms Madi. The two white rules run from the page margin to 33 px short of the text, so they stretch or shrink with the words.
- tiktok-cover: first line script (first word of the title), second line caps (rest of the title), then the seconds line and the logo. A one-word title puts the category in the script line.
- Titles and category lines shrink to fit; nothing else is scaled.
- Text is drawn as outlines from the bundled fonts, so results do not depend on the computer.
