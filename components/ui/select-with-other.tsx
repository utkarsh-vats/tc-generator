// /components/ui/select-with-other.tsx

import { InputGroup } from "./input-group";
import { SelectGroup } from "./select-group";

export interface SelectWithOtherProps {
	label: string;
	value: string;
	onChange: (val: string) => void;
	options: readonly string[];
	otherValue: string;
	onOtherChange: (val: string) => void;
	required?: boolean;
}

// A select plus a free-text box shown when "Other" is picked; spans both grid columns
export function SelectWithOther(props: SelectWithOtherProps) {
	return (
		<div className="flex md:col-span-2 gap-4">
			<div className="w-1/2">
				<SelectGroup
					label={props.label}
					value={props.value}
					onChange={props.onChange}
					options={props.options}
					required={props.required}
				/>
			</div>
			<div className="w-1/2">
				{props.value === "Other" && (
					<InputGroup
						label={`Other ${props.label}`}
						value={props.otherValue}
						onChange={props.onOtherChange}
						required={false}
					/>
				)}
			</div>
		</div>
	);
}
