/*
 * Synthetic UI5 module for the metadata generator's tests: an enum with a
 * value deprecated in its JSDoc, the shape of sap.m.InputType.Date.
 */
sap.ui.define(["sap/ui/base/DataType"], function(DataType) {
	"use strict";

	/**
	 * @enum {string}
	 * @public
	 */
	var Mode = {
		/**
		 * Still fine.
		 * @public
		 */
		Text : "Text",
		/**
		 * The old one.
		 * @public
		 * @deprecated Since version 1.9.1.
		 * Please use dedicated {@link my.lib.Picker} instead.
		 */
		Date : "Date",
		/**
		 * The newer one.
		 * @since 1.40
		 * @deprecated As of version 1.120, use Text
		 */
		Week : "Week"
	};

	DataType.registerEnum("my.lib.Mode", Mode);

	return Mode;
});
