# crop-plan.json

`npm run cirg:images -- plan <folder>` writes one per recipe to `projects/<recipe>/images/crop-plan.json`. You fill the gaps; `apply` reads it and writes each image as a new version, `output/<recipe>/images/<role>/v-N/<role>.jpg`, with the photo, crop and text used in `v-N/assets/`.

```json
{
  "recipe": "chocolate-fudge-cake",
  "sourceDir": "photos/chocolate-fudge-cake",
  "title": "Chocolate Fudge Cake",
  "category": "Desserts",
  "seconds": 30,
  "tiktokTitle": null,
  "ingredients": ["Plain Flour", "Cocoa Powder"],
  "sources": [{ "file": "IMG_1.jpg", "width": 4000, "height": 3000 }],
  "outputs": {
    "pinterest": { "photo": "close-up", "source": "IMG_1.jpg", "crop": { "left": 600, "top": 0, "width": 2000, "height": 3000 } },
    "instagram-post": { "photo": "close-up", "source": "IMG_1.jpg", "focus": { "x": 0.5, "y": 0.45 } },
    "ingredient": {
      "photo": "flat lay",
      "source": "IMG_4.jpg",
      "crop": null,
      "labels": [{ "text": "Plain Flour", "x": 400, "y": 300 }]
    }
  }
}
```

| Field | Meaning |
| --- | --- |
| `title`, `category` | Required. From the draft, else from the editor. Title is uppercased in the image. |
| `seconds` | Number in "N SECONDS RECIPE WITH" on the tiktok cover. Default 30. |
| `tiktokTitle` | Optional. Overrides the title on the tiktok cover. The first word goes in script, the rest in caps. |
| `ingredients` | Names from the draft, for reference when writing `labels`. |
| `sources` | Every photo and its pixel size. Do not edit. |
| `outputs.<role>.source` | File name from `sources`. `null` means skip this role. |
| `outputs.<role>.crop` | `{ left, top, width, height }` in source pixels. Any shape: it is adjusted to the output's shape around its centre and kept inside the photo. |
| `outputs.<role>.focus` | Used when `crop` is null: `{ x, y }`, 0 to 1, the centre of the biggest possible crop. Default centre. |
| `outputs.ingredient.labels` | `{ text, x, y }` per label; x,y is the label centre in output pixels (1922x1281). Required for the ingredient role. |

Roles: `pinterest`, `pinterest-hidden`, `story`, `instagram-post`, `tiktok-cover`, `featured`, `ingredient`, `cover`.

Long titles shrink to fit. A one-word title uses one line.
