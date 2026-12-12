/*
 * Synthetic UI5 module for the metadata generator's tests: `string`
 * properties whose setters validate against enums, the shape of
 * sap.m.ObjectStatus.setState, and four that must NOT be read as one.
 */
sap.ui.define(["sap/ui/core/Control", "sap/ui/base/DataType"], function(Control, DataType) {
	"use strict";

	var Status = Control.extend("my.lib.Status", {
		metadata: {
			properties: {
				/** a ValueState or an IndicationColor */
				state : {type : "string", defaultValue : "None"},
				/** a MessageType or an IndicationColor - validated in validateProperty */
				band : {type : "string", defaultValue : "None"},
				/** declared as the enum itself */
				level : {type : "sap.ui.core.ValueState", defaultValue : "None"},
				/** checked, but a wrong value is only logged */
				tone : {type : "string", defaultValue : "None"},
				/** the check names another variable */
				mood : {type : "string", defaultValue : "None"}
			}
		}
	});

	Status.prototype.setState = function(sValue) {
		if (sValue == null) {
			sValue = "None";
		} else if (!DataType.getType("sap.ui.core.ValueState").isValid(sValue) && !DataType.getType("sap.ui.core.IndicationColor").isValid(sValue)) {
			throw new Error('"' + sValue + '" is not a value of the enums');
		}
		return this.setProperty("state", sValue);
	};

	Status.prototype.validateProperty = function(sPropertyName, oValue) {
		if (sPropertyName === "band" && !DataType.getType("sap.ui.core.IndicationColor").isValid(oValue)) {
			throw new Error("no");
		}
		return Control.prototype.validateProperty.apply(this, arguments);
	};

	Status.prototype.setLevel = function(sValue) {
		if (!DataType.getType("sap.ui.core.ValueState").isValid(sValue)) {
			throw new Error("no");
		}
		return this.setProperty("level", sValue);
	};

	Status.prototype.setTone = function(sValue) {
		if (!DataType.getType("sap.ui.core.ValueState").isValid(sValue)) {
			sValue = "None";
		}
		return this.setProperty("tone", sValue);
	};

	Status.prototype.setMood = function(sValue) {
		var sOther = this.getTone();
		if (!DataType.getType("sap.ui.core.ValueState").isValid(sOther)) {
			throw new Error("no");
		}
		return this.setProperty("mood", sValue);
	};

	return Status;
});
