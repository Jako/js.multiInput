# js.multiInput

Transform a textarea into multiple inputs, with plus and minus buttons to add and remove records. It has no dependencies. It is the successor of [jq.multiInput](https://github.com/Jako/jq.multiInput) without jQuery.

The textarea is hidden and updated on every change. With `json: true` it contains a JSON encoded array, which has to be decoded on the server side.

## Usage

```html
<link href="dist/css/multiinput.min.css" rel="stylesheet">
<textarea id="participants" name="participants"></textarea>
<script src="dist/js/multiinput.min.js"></script>
<script>
    var participants = new MultiInput('#participants', {
        json: true,
        input: '<div class="inputElement"><input name="firstname" type="text"></div>'
    });
</script>
```

The default buttons use Font Awesome 4 icons.

## Options

| Option | Default | Description |
| --- | --- | --- |
| `input` | a text input | Markup of one record: HTML string, element or `<template>` |
| `limit` | `3` | Maximum number of records |
| `json` | `false` | Save the records as JSON, with the input names as keys |
| `separator` | `'\n'` | Separator between records, without `json` |
| `inputSeparator` | `'\|\|'` | Separator between the inputs of a record, without `json` |
| `trimSeparator` | `false` | Remove leading and trailing separators |
| `onElementAdd` | `null` | `function (row, instance)` |
| `onElementRemove` | `null` | `function (row, instance)` |
| `addButtonHtml` | `null` | Own markup for the add button, needs the class `add` |
| `removeButtonHtml` | `null` | Own markup for the remove button, needs the class `remove` |
| `i18n` | English | `limitMessage`, `addText`, `removeText` |

An element with the class `number` inside `input` shows the position of the record.

## Methods

| Method | Description |
| --- | --- |
| `add(afterRow)` | Add an empty record |
| `remove(row)` | Remove a record, the last one is only cleared |
| `clear()` | Remove all records but the first one and empty it |
| `save()` | Write the values into the textarea, i.e. after setting values by script |
| `destroy()` | Remove the inputs and show the textarea again |
| `MultiInput.init(selector, options)` | Initialize all matching textareas |
| `MultiInput.get(element)` | Get the instance of a textarea |

## Migrating from jq.multiInput

The stored data and the CSS classes are the same. These things differ:

- `$('#p').multiInput(options)` is now `new MultiInput('#p', options)`.
- `input` takes markup or a DOM element instead of a jQuery object.
- The callbacks get a DOM element instead of a jQuery object.
- The buttons are `<button>` elements instead of links.
- The options `clearInputs` and `element` are removed.
- `onElementRemove` is not called, if the last record is only cleared.
- All `[[` and `]]` are escaped in JSON mode, not only the first ones.
- Radio buttons in JSON mode can be selected separately in each record.

## Development

```
npm install
npm run build
npm test
```

`npm run build` writes the files to `dist` and copies them to `docs/dist` for the demo.
