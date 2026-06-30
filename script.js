const input = document.getElementById("input");
const output = document.getElementById("output");

function updateOutput(){

    output.value = input.value;

}

input.addEventListener("input", updateOutput);

function removeCommas(){

    output.value = output.value.replaceAll(",", "");

}

function removeSpaces(){

    output.value = output.value.replace(/\s+/g," ");

}

function copyOutput(){

    navigator.clipboard.writeText(output.value);

    alert("Copied!");

}

function clearBoxes(){

    input.value = "";
    output.value = "";

}