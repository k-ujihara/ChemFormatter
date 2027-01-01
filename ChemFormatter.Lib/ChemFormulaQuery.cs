// MIT License
// 
// Copyright (c) 2018 Kazuya Ujihara
// 
// Permission is hereby granted, free of charge, to any person obtaining a copy
// of this software and associated documentation files (the "Software"), to deal
// in the Software without restriction, including without limitation the rights
// to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
// copies of the Software, and to permit persons to whom the Software is
// furnished to do so, subject to the following conditions:
// 
// The above copyright notice and this permission notice shall be included in all
// copies or substantial portions of the Software.
// 
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
// IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
// FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
// AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
// LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
// OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
// SOFTWARE.

using System.Collections.Generic;

namespace ChemFormatter
{
    public static class ChemFormulaQuery
    {
        public static IEnumerable<PCommand> MakeCommand(string text) => MakeCommand(text, false);

        /// <param name="ignoreIsotopes">Whether 13 of 13CO2 is a number of molecules, and not the mass number of C.</param>
        public static IEnumerable<PCommand> MakeCommand(string text, bool ignoreIsotopes)
        {
            var commands = new List<PCommand>();

            CommandFactory.AddChemFormulaPrefixCommands(commands, text);
            CommandFactory.AddSubscriptCommands(commands, text);
            CommandFactory.AddOxidationStateCommands(commands, text);
            if (!ignoreIsotopes)
                CommandFactory.AddMassNumberCommands(commands, text);
            CommandFactory.AddHapticityCommands(commands, text);
            CommandFactory.AddFluorinatedArylCommands(commands, text);
            CommandFactory.AddTripleBondCommands(commands, text);

            return commands;
        }
    }
}
