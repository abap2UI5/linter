/*
 * Synthetic UI5 module for the metadata generator's tests: classes that
 * override the generic addAggregation( ). Four hand every call on to the
 * class they inherit from (the shapes of sap.m.Select, sap.ui.table.Table,
 * sap.m.UploadSet and sap.ui.core.XMLComposite) and are NOT flagged as
 * widening their aggregations; five decide for themselves and are.
 */
sap.ui.define(["sap/ui/core/Control"], function(Control) {
	"use strict";

	var meta = function() { return { metadata: { aggregations: { items: { type: "sap.ui.core.Item", multiple: true } } } }; };

	// ---- passes on: bookkeeping, then the inherited call
	var PassesOn = Control.extend("my.lib.PassesOn", meta());
	PassesOn.prototype.addAggregation = function(sAggregationName, oObject, bSuppressInvalidate) {
		if (sAggregationName === "items" && !bSuppressInvalidate) {
			this.invalidate(oObject);
		}
		return Control.prototype.addAggregation.apply(this, arguments);
	};

	// ---- passes on: an early return through the same call
	var EarlyCall = Control.extend("my.lib.EarlyCall", meta());
	EarlyCall.prototype.addAggregation = function(sAggregationName, oObject, bSuppressInvalidate) {
		if (sAggregationName === "_hidden{") {
			return Control.prototype.addAggregation.call(this, sAggregationName, oObject, true);
		}
		return Control.prototype.addAggregation.apply(this, arguments);
	};

	// ---- passes on: the call first, bookkeeping after it, no return
	var CallFirst = Control.extend("my.lib.CallFirst", meta());
	CallFirst.prototype.addAggregation = function (sAggregationName, oObject, bSuppressInvalidate) {
		Control.prototype.addAggregation.call(this, sAggregationName, oObject, bSuppressInvalidate);
		if (oObject && sAggregationName === "items") {
			this._project(oObject);
		}
	};

	// ---- passes on: the arguments as an array, the third one computed
	var ArrayArgs = Control.extend("my.lib.ArrayArgs", meta());
	ArrayArgs.prototype.addAggregation = function (sName, oObject, bSuppressInvalidate) {
		return Control.prototype.addAggregation.apply(this, [sName, oObject, this.getSuppress(sName, bSuppressInvalidate)]);
	};

	// ---- decides: forwards to an inner control, which takes what IT declares
	var Forwards = Control.extend("my.lib.Forwards", meta());
	Forwards.prototype.addAggregation = function (sAggregationName, oObject, bSuppressInvalidate) {
		return this._getControl().addAggregation(sAggregationName, oObject, bSuppressInvalidate);
	};

	// ---- decides: branches on what the object is, the inherited call is one arm
	var Branches = Control.extend("my.lib.Branches", meta());
	Branches.prototype.addAggregation = function (sAggregationName, oObject, bSuppressInvalidate) {
		if (oObject instanceof Forwards) {
			this._aStashed.push(oObject);
		} else {
			Control.prototype.addAggregation.call(this, sAggregationName, oObject, bSuppressInvalidate);
		}
		return this;
	};

	// ---- decides: never calls up
	var NeverCalls = Control.extend("my.lib.NeverCalls", meta());
	NeverCalls.prototype.addAggregation = function (sName, oButton, bSuppressInvalidate) {
		if (sName === "content") {
			return this.addContent(oButton, bSuppressInvalidate);
		}
	};

	// ---- decides: hands on ANOTHER object
	var Wraps = Control.extend("my.lib.Wraps", meta());
	Wraps.prototype.addAggregation = function (sName, oObject, bSuppressInvalidate) {
		return Control.prototype.addAggregation.call(this, sName, this._wrap(oObject), bSuppressInvalidate);
	};

	// ---- decides: returns before the inherited call is reached
	var ReturnsEarly = Control.extend("my.lib.ReturnsEarly", meta());
	ReturnsEarly.prototype.addAggregation = function (sName, oObject, bSuppressInvalidate) {
		if (oObject.isSpecial) {
			return this;
		}
		return Control.prototype.addAggregation.apply(this, arguments);
	};

	// ---- no override at all
	var Plain = Control.extend("my.lib.Plain", meta());

	return PassesOn;
});
