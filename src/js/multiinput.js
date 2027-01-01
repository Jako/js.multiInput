// MultiInput
// Author: Thomas Jakobi <thomas.jakobi@partout.info>
(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.MultiInput = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    var instances = new WeakMap();

    var defaults = {
        input: null,
        limit: 3,
        separator: '\n',
        inputSeparator: '||',
        trimSeparator: false,
        onElementAdd: null,
        onElementRemove: null,
        json: false,
        addButtonHtml: null,
        removeButtonHtml: null,
        i18n: {
            limitMessage: 'Limit reached',
            addText: 'Add',
            removeText: 'Remove'
        }
    };

    function toElement(doc, html) {
        var template = doc.createElement('template');
        template.innerHTML = html.trim();
        return template.content.firstElementChild;
    }

    function escapeRegExp(value) {
        return value.replace(/[.*+?^${}()|[\]\\\/-]/g, '\\$&');
    }

    function trimExpression(separator) {
        var escaped = escapeRegExp(separator);
        return new RegExp('^(' + escaped + ')+|(' + escaped + ')+$', 'gm');
    }

    function isCheckable(field) {
        return field.type === 'checkbox' || field.type === 'radio';
    }

    function fieldsOf(row) {
        var skip = ['button', 'submit', 'reset', 'image', 'file'];
        return Array.prototype.filter.call(row.querySelectorAll('input, select, textarea'), function (field) {
            return skip.indexOf(field.type) === -1 && !field.closest('.add, .remove');
        });
    }

    function fieldName(field) {
        return field.getAttribute('data-name') || field.getAttribute('name');
    }

    // Select the default options of a select, or the first option of a single select without one
    function resetSelect(select) {
        var index = 0;
        Array.prototype.forEach.call(select.options, function (option, i) {
            option.selected = option.defaultSelected;
            if (option.defaultSelected) {
                index = i;
            }
        });
        if (!select.multiple) {
            select.selectedIndex = index;
        }
    }

    function resetField(field) {
        if (field.tagName === 'SELECT') {
            resetSelect(field);
        } else if (isCheckable(field)) {
            field.checked = false;
        } else {
            field.value = '';
        }
    }

    function setFieldValue(field, value) {
        if (value === null || value === undefined) {
            return;
        }
        if (isCheckable(field)) {
            field.checked = field.value === String(value);
        } else if (field.tagName === 'SELECT') {
            var values = (field.multiple) ? [].concat(value).join(',').split(',') : [String(value)];
            var matches = Array.prototype.filter.call(field.options, function (option) {
                return values.indexOf(option.value) !== -1;
            });
            // Keep the default option, if there is no empty option to select
            if (value === '' && !matches.length) {
                return;
            }
            Array.prototype.forEach.call(field.options, function (option) {
                option.selected = matches.indexOf(option) !== -1;
            });
        } else {
            field.value = value;
        }
    }

    function getFieldValue(field) {
        if (isCheckable(field)) {
            return (field.checked) ? field.value : '';
        }
        if (field.tagName === 'SELECT' && field.multiple) {
            return Array.prototype.map.call(field.selectedOptions, function (option) {
                return option.value;
            });
        }
        return field.value;
    }

    /**
     * Transform a textarea into multiple input elements
     * @param {Element|String} element The textarea or a selector for it
     * @param {Object} options The options
     * @constructor
     */
    function MultiInput(element, options) {
        if (typeof element === 'string') {
            element = document.querySelector(element);
        }
        if (!element) {
            throw new Error('MultiInput: element not found');
        }
        if (instances.has(element)) {
            return instances.get(element);
        }

        options = options || {};
        this.options = Object.assign({}, defaults, options);
        this.options.i18n = Object.assign({}, defaults.i18n, options.i18n);
        this.element = element;
        this.document = element.ownerDocument;
        this.nextSuffix = 0;
        this.template = this.createTemplate();

        var values = this.readValues();

        this.container = this.document.createElement('div');
        this.container.className = 'multiInput';
        if (element.id) {
            this.container.id = element.id + 'Inputs';
        }
        this.handleClick = this.handleClick.bind(this);
        this.save = this.save.bind(this);
        this.container.addEventListener('click', this.handleClick);
        this.container.addEventListener('input', this.save);
        this.container.addEventListener('change', this.save);

        this.display = element.style.display;
        element.style.display = 'none';
        element.parentNode.insertBefore(this.container, element);
        instances.set(element, this);

        (values.length ? values : [null]).forEach(function (value) {
            var row = this.createRow(value);
            this.container.appendChild(row);
            this.rowAdded(row);
        }, this);
        this.renumber();
    }

    /**
     * Initialize all elements matching a selector
     * @param {String} selector The selector
     * @param {Object} options The options
     * @return {MultiInput[]} The instances
     */
    MultiInput.init = function (selector, options) {
        return Array.prototype.map.call(document.querySelectorAll(selector), function (element) {
            return new MultiInput(element, options);
        });
    };

    /**
     * Get the instance of an element
     * @param {Element} element The element
     * @return {MultiInput|null} The instance
     */
    MultiInput.get = function (element) {
        return instances.get(element) || null;
    };

    Object.defineProperty(MultiInput.prototype, 'rows', {
        get: function () {
            return Array.prototype.slice.call(this.container.children);
        }
    });

    Object.defineProperty(MultiInput.prototype, 'elementCount', {
        get: function () {
            return this.container.children.length;
        }
    });

    MultiInput.prototype.createTemplate = function () {
        var input = this.options.input;
        if (typeof input === 'string') {
            input = toElement(this.document, input);
        } else if (input && input.tagName === 'TEMPLATE') {
            input = input.content.firstElementChild;
        }
        if (!input) {
            input = this.document.createElement('input');
            input.type = 'text';
            input.name = input.id = (this.element.id || this.element.name || 'multi') + 'Input';
        }
        return input;
    };

    MultiInput.prototype.createButton = function (html, className, icon, text) {
        if (html) {
            return toElement(this.document, html);
        }
        var button = toElement(this.document, '<button type="button" class="' + className + '">' +
            '<i class="fa fa-lg ' + icon + '" aria-hidden="true"></i><span class="sr-only"></span></button>');
        button.querySelector('.sr-only').textContent = text;
        return button;
    };

    MultiInput.prototype.readValues = function () {
        var content = this.element.value;
        if (this.options.json) {
            return (content.trim()) ? [].concat(JSON.parse(content)) : [];
        }
        content = content.replace(/\s+$/, '');
        return (content) ? content.split(this.options.separator) : [];
    };

    MultiInput.prototype.createRow = function (value) {
        var suffix = this.nextSuffix++;
        var row = this.document.createElement('div');
        row.className = 'inputWrapper';
        row.appendChild(this.document.importNode(this.template, true));

        ['id', 'for'].concat(this.options.json ? [] : ['name']).forEach(function (attribute) {
            row.querySelectorAll('[' + attribute + ']').forEach(function (node) {
                node.setAttribute(attribute, node.getAttribute(attribute) + suffix);
            });
        });

        var fields = fieldsOf(row);
        fields.forEach(function (field) {
            // Radios with the same name in different rows would form one group
            if (this.options.json && field.type === 'radio' && field.name) {
                field.setAttribute('data-name', field.name);
                field.name = field.name + '_' + (this.element.id || '') + suffix;
            }
            resetField(field);
        }, this);

        if (value !== null) {
            if (this.options.json) {
                fields.forEach(function (field) {
                    var name = fieldName(field);
                    if (name && Object.prototype.hasOwnProperty.call(value, name)) {
                        setFieldValue(field, value[name]);
                    }
                });
            } else {
                value.split(this.options.inputSeparator).forEach(function (part, index) {
                    if (fields[index]) {
                        setFieldValue(fields[index], part);
                    }
                });
            }
        }

        row.appendChild(this.createButton(this.options.addButtonHtml, 'add', 'fa-plus-circle', this.options.i18n.addText));
        row.appendChild(this.createButton(this.options.removeButtonHtml, 'remove', 'fa-minus-circle', this.options.i18n.removeText));
        return row;
    };

    MultiInput.prototype.rowAdded = function (row) {
        if (typeof this.options.onElementAdd === 'function') {
            this.options.onElementAdd(row, this);
        }
    };

    MultiInput.prototype.rowRemoved = function (row) {
        if (typeof this.options.onElementRemove === 'function') {
            this.options.onElementRemove(row, this);
        }
    };

    MultiInput.prototype.renumber = function () {
        this.rows.forEach(function (row, index) {
            row.querySelectorAll('.number').forEach(function (node) {
                node.textContent = index + 1;
            });
        });
    };

    MultiInput.prototype.handleClick = function (event) {
        var button = event.target.closest('.add, .remove');
        if (!button || !this.container.contains(button)) {
            return;
        }
        event.preventDefault();
        var row = button.closest('.inputWrapper');
        if (button.classList.contains('add')) {
            this.add(row);
        } else {
            this.remove(row);
        }
    };

    /**
     * Add an empty row
     * @param {Element} [after] Insert the row after this one, at the end without it
     * @return {Element|null} The new row, null if the limit is reached
     */
    MultiInput.prototype.add = function (after) {
        if (this.elementCount >= this.options.limit) {
            alert(this.options.i18n.limitMessage);
            return null;
        }
        var row = this.createRow(null);
        this.container.insertBefore(row, after ? after.nextSibling : null);
        this.renumber();
        this.rowAdded(row);
        this.save();
        return row;
    };

    /**
     * Remove a row, the last remaining row is only cleared
     * @param {Element} row The row
     */
    MultiInput.prototype.remove = function (row) {
        if (this.elementCount > 1) {
            this.container.removeChild(row);
            this.renumber();
            this.save();
            this.rowRemoved(row);
        } else {
            fieldsOf(row).forEach(resetField);
            this.save();
        }
    };

    /**
     * Remove all rows but the first one and clear its inputs
     */
    MultiInput.prototype.clear = function () {
        var rows = this.rows;
        rows.slice(1).forEach(this.remove, this);
        fieldsOf(rows[0]).forEach(resetField);
        this.save();
    };

    /**
     * Write the values of all rows into the element
     */
    MultiInput.prototype.save = function () {
        var options = this.options;
        var data = this.rows.map(function (row) {
            var fields = fieldsOf(row);
            if (options.json) {
                var values = {};
                fields.forEach(function (field) {
                    var name = fieldName(field);
                    // An unchecked checkbox or radio must not overwrite a checked one of the same name
                    if (name && (!isCheckable(field) || field.checked || !(name in values))) {
                        values[name] = getFieldValue(field);
                    }
                });
                return values;
            }
            var joined = fields.map(getFieldValue).join(options.inputSeparator);
            return (options.trimSeparator) ? joined.replace(trimExpression(options.inputSeparator), '') : joined;
        });

        var result;
        if (options.json) {
            // Don't let MODX parse the values as tags
            result = JSON.stringify(data).replace(/\[(?=\[)/g, '[ ').replace(/](?=])/g, '] ');
        } else {
            result = data.join(options.separator);
            if (options.trimSeparator) {
                result = result.replace(trimExpression(options.separator), '');
            }
        }
        this.element.defaultValue = result;
        this.element.value = result;
    };

    /**
     * Remove the inputs and show the element again
     */
    MultiInput.prototype.destroy = function () {
        this.container.remove();
        this.element.style.display = this.display;
        instances.delete(this.element);
    };

    return MultiInput;
}));
