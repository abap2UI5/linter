/*
 * Synthetic UI5 module for the metadata generator's tests: an enum that
 * renamed a key and kept the old one as a deprecated alias of the same
 * value - the shape of sap.ui.unified.FileUploaderHttpRequestMethod (Post
 * and, later, POST, both "POST").
 */
sap.ui.define(["sap/ui/base/DataType"], function(DataType) {
	"use strict";

	/**
	 * @enum {string}
	 * @public
	 */
	var Method = {
		/**
		 * The current key, dated by nothing of its own.
		 * @public
		 */
		POST : "POST",
		/**
		 * The old key of the same value.
		 * @public
		 * @deprecated Since 1.145.0, use {@link my.lib.Method.POST} instead
		 */
		Post : "POST",
		/**
		 * A second key that says when it came.
		 * @since 1.130
		 */
		LATE : "Late",
		/**
		 * Its older sibling, not deprecated.
		 * @public
		 */
		Late : "Late",
		/**
		 * One key, one value.
		 * @public
		 */
		Plain : "Plain"
	};

	DataType.registerEnum("my.lib.Method", Method);

	return Method;
});
