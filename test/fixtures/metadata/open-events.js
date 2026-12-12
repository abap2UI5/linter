/*
 * Synthetic UI5 module for the metadata generator's tests: fire calls that
 * hand over an object the class does not spell, against the ones whose
 * parameters can still be read. ColorPickerPopover re-fires its inner
 * ColorPicker's `oEvent.getParameters( )`; SearchField builds `mParams` as a
 * literal and adds one key; Select's `fireChange` override hands its own
 * argument on to `fireEvent`; SelectDialog defines a getter on its object.
 */
sap.ui.define(["sap/ui/core/Control"], function(Control) {
	"use strict";

	var Box = Control.extend("my.lib.Box", {
		metadata: {
			library: "my.lib",
			events: {
				// re-fired from an inner control: open
				relay: { parameters: { hex: { type: "string" } } },
				// a stored copy of someone else's parameters: open
				stored: { parameters: { hex: { type: "string" } } },
				// a local literal plus one write: closed, with both keys
				search: { parameters: { query: { type: "string" } } },
				// an override handing its own argument on: closed
				change: { parameters: { selectedItem: { type: "sap.ui.core.Item" } } },
				// a local object handed to another call first: open
				confirm: { parameters: { selectedItem: { type: "sap.ui.core.Item" } } },
				// a literal with a spread: open
				spread: { parameters: { a: { type: "string" } } },
				// fired with no argument only: closed
				quiet: { parameters: { a: { type: "string" } } }
			}
		}
	});

	Box.prototype._wire = function(oInner) {
		oInner.attachLiveChange(function (oEvent) {
			this.fireRelay(oEvent.getParameters());
		}.bind(this));
		oInner.attachChange(function (oEvent) {
			this._oLast = jQuery.extend({}, oEvent.getParameters());
		}.bind(this));
		this.fireStored(this._oLast);
	};

	Box.prototype._search = function(sValue, bEsc) {
		var mParams = {
			query: sValue,
			clearButtonPressed: false
		};
		if (bEsc) {
			mParams.escPressed = true;
		}
		this.fireSearch(mParams);
	};

	Box.prototype.fireChange = function(mParameters) {
		this._oSel = mParameters.selectedItem;
		return this.fireEvent("change", mParameters);
	};

	Box.prototype._select = function(oItem) {
		this.fireChange({ selectedItem: oItem, previousItem: null });
	};

	Box.prototype._confirm = function(oItem) {
		var mParams = { selectedItem: oItem };
		Object.defineProperty(mParams, "selectedContexts", { get: function () { return []; } });
		this.fireConfirm(mParams);
	};

	Box.prototype._spread = function(mRest) {
		this.fireSpread({ a: 1, ...mRest });
		this.fireQuiet();
		this.fireEvent("quiet");
	};

	return Box;
});
