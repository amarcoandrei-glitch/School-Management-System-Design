import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Input } from '../ui/input';
import { Button } from '../ui/button';
import { Label } from '../ui/label';
import { Badge } from '../ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '../ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import {
  Settings,
  DollarSign,
  Edit,
  Save,
  X,
  Plus,
  Trash2,
  BookOpen,
  GraduationCap,
} from 'lucide-react';
import { collection, query, onSnapshot, doc, setDoc, deleteDoc, serverTimestamp, getDocs } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { toast } from 'sonner@2.0.3';
import { departments } from '../../lib/departments';

interface MiscellaneousFee {
  name: string;
  amount: number;
}

interface FeeStructure {
  id: string; // program name
  program: string;
  department: string;
  tuitionFee: number;
  miscellaneousFees: MiscellaneousFee[];
  totalMiscFees: number;
  totalPerSemester: number; // tuition + misc (without course fees)
  createdAt?: any;
  updatedAt?: any;
}

const DEFAULT_MISC_FEES: MiscellaneousFee[] = [
  { name: 'Registration Fee', amount: 1500 },
  { name: 'Library Fee', amount: 800 },
  { name: 'Laboratory Fee', amount: 2000 },
  { name: 'Athletic Fee', amount: 500 },
  { name: 'Medical/Dental Fee', amount: 600 },
  { name: 'Student Activity Fee', amount: 400 },
  { name: 'Internet/Computer Fee', amount: 1200 },
  { name: 'ID Card Fee', amount: 150 },
];

export function FeeStructureManagement() {
  const [feeStructures, setFeeStructures] = useState<FeeStructure[]>([]);
  const [loading, setLoading] = useState(true);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [selectedProgram, setSelectedProgram] = useState<string>('');
  const [selectedDepartment, setSelectedDepartment] = useState<string>('');
  const [tuitionFee, setTuitionFee] = useState<string>('15000');
  const [miscFees, setMiscFees] = useState<MiscellaneousFee[]>([...DEFAULT_MISC_FEES]);
  const [newFeeName, setNewFeeName] = useState('');
  const [newFeeAmount, setNewFeeAmount] = useState('');
  const [saving, setSaving] = useState(false);
  const [editingStructureId, setEditingStructureId] = useState<string | null>(null);

  useEffect(() => {
    const q = query(collection(db, 'fee_structures'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const structures = snapshot.docs.map(doc => {
        const data = doc.data();
        const totalMisc = (data.miscellaneousFees || []).reduce((sum: number, fee: MiscellaneousFee) => sum + fee.amount, 0);
        return {
          id: doc.id,
          ...data,
          totalMiscFees: totalMisc,
          totalPerSemester: (data.tuitionFee || 0) + totalMisc,
        } as FeeStructure;
      });
      setFeeStructures(structures);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
    }).format(amount);
  };

  const getAllPrograms = () => {
    const allPrograms: Array<{ dept: string, program: string }> = [];
    
    Object.entries(departments).forEach(([deptKey, deptData]) => {
      deptData.programs.forEach(program => {
        allPrograms.push({
          dept: deptKey,
          program: program
        });
      });
    });

    return allPrograms;
  };

  const handleAddNewFee = () => {
    if (!newFeeName.trim() || !newFeeAmount || parseFloat(newFeeAmount) <= 0) {
      toast.error('Please enter valid fee name and amount');
      return;
    }

    const amount = parseFloat(newFeeAmount);
    setMiscFees([...miscFees, { name: newFeeName.trim(), amount }]);
    setNewFeeName('');
    setNewFeeAmount('');
  };

  const handleRemoveFee = (index: number) => {
    setMiscFees(miscFees.filter((_, i) => i !== index));
  };

  const handleUpdateFeeAmount = (index: number, newAmount: string) => {
    const amount = parseFloat(newAmount);
    if (isNaN(amount) || amount < 0) return;
    
    const updated = [...miscFees];
    updated[index].amount = amount;
    setMiscFees(updated);
  };

  const handleCreateNew = () => {
    setEditingStructureId(null);
    setSelectedProgram('');
    setSelectedDepartment('');
    setTuitionFee('15000');
    setMiscFees([...DEFAULT_MISC_FEES]);
    setEditDialogOpen(true);
  };

  const handleEdit = (structure: FeeStructure) => {
    setEditingStructureId(structure.id);
    setSelectedProgram(structure.program);
    setSelectedDepartment(structure.department);
    setTuitionFee(structure.tuitionFee.toString());
    setMiscFees([...structure.miscellaneousFees]);
    setEditDialogOpen(true);
  };

  const handleSave = async () => {
    if (!selectedProgram) {
      toast.error('Please select a program');
      return;
    }

    const tuition = parseFloat(tuitionFee);
    if (isNaN(tuition) || tuition < 0) {
      toast.error('Please enter a valid tuition fee');
      return;
    }

    if (miscFees.length === 0) {
      toast.error('Please add at least one miscellaneous fee');
      return;
    }

    setSaving(true);
    try {
      // Use program name as document ID for easy lookup
      const docId = selectedProgram;

      const feeStructureData = {
        program: selectedProgram,
        department: selectedDepartment,
        tuitionFee: tuition,
        miscellaneousFees: miscFees,
        updatedAt: serverTimestamp(),
      };

      if (!editingStructureId) {
        // Creating new
        await setDoc(doc(db, 'fee_structures', docId), {
          ...feeStructureData,
          createdAt: serverTimestamp(),
        });
        toast.success('Fee structure created successfully');
      } else {
        // Updating existing
        await setDoc(doc(db, 'fee_structures', docId), feeStructureData, { merge: true });
        toast.success('Fee structure updated successfully');
      }

      setEditDialogOpen(false);
      setEditingStructureId(null);
      setSelectedProgram('');
      setSelectedDepartment('');
      setTuitionFee('15000');
      setMiscFees([...DEFAULT_MISC_FEES]);
    } catch (error) {
      console.error('Error saving fee structure:', error);
      toast.error('Failed to save fee structure');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (structureId: string, programName: string) => {
    if (!confirm(`Are you sure you want to delete the fee structure for ${programName}? This action cannot be undone.`)) {
      return;
    }

    try {
      await deleteDoc(doc(db, 'fee_structures', structureId));
      toast.success('Fee structure deleted successfully');
    } catch (error) {
      console.error('Error deleting fee structure:', error);
      toast.error('Failed to delete fee structure');
    }
  };

  const calculateTotal = () => {
    const tuition = parseFloat(tuitionFee) || 0;
    const totalMisc = miscFees.reduce((sum, fee) => sum + fee.amount, 0);
    return tuition + totalMisc;
  };

  const allPrograms = getAllPrograms();
  const existingProgramIds = new Set(feeStructures.map(fs => fs.program));
  const availablePrograms = editingStructureId 
    ? allPrograms 
    : allPrograms.filter(p => !existingProgramIds.has(p.program));

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <div className="text-center space-y-4">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto"></div>
          <p className="text-muted-foreground">Loading fee structures...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card className="rounded-2xl border-border shadow-sm">
        <CardHeader className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-t-2xl">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-2xl flex items-center gap-2">
                <Settings className="h-6 w-6" />
                Fee Structure Management
              </CardTitle>
              <CardDescription className="mt-2">
                Configure tuition and miscellaneous fees for each program. These fees will be automatically applied to student billing.
              </CardDescription>
            </div>
            <Button onClick={handleCreateNew} className="rounded-xl">
              <Plus className="h-4 w-4 mr-2" />
              Add Program
            </Button>
          </div>
        </CardHeader>
      </Card>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="rounded-2xl border-border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-muted-foreground">Total Programs</CardTitle>
            <GraduationCap className="h-5 w-5 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-primary">{feeStructures.length}</div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-muted-foreground">Average Tuition</CardTitle>
            <DollarSign className="h-5 w-5 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-primary">
              {feeStructures.length > 0
                ? formatCurrency(feeStructures.reduce((sum, fs) => sum + fs.tuitionFee, 0) / feeStructures.length)
                : formatCurrency(0)}
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-muted-foreground">Average Total/Semester</CardTitle>
            <DollarSign className="h-5 w-5 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-primary">
              {feeStructures.length > 0
                ? formatCurrency(feeStructures.reduce((sum, fs) => sum + fs.totalPerSemester, 0) / feeStructures.length)
                : formatCurrency(0)}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Fee Structures Table */}
      <Card className="rounded-2xl border-border shadow-sm">
        <CardHeader>
          <CardTitle>Program Fee Structures</CardTitle>
          <CardDescription>
            Manage fees for each college program (excludes course-specific fees)
          </CardDescription>
        </CardHeader>
        <CardContent>
          {feeStructures.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <BookOpen className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p>No fee structures configured yet</p>
              <p className="text-sm mt-1">Click "Add Program" to create your first fee structure</p>
            </div>
          ) : (
            <div className="border rounded-xl overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead>Program</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Tuition Fee</TableHead>
                    <TableHead>Misc. Fees</TableHead>
                    <TableHead>Total/Semester</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {feeStructures.map((structure) => (
                    <TableRow key={structure.id}>
                      <TableCell>
                        <div className="font-medium">{structure.program}</div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="rounded-full uppercase">
                          {structure.department}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <span className="font-medium">{formatCurrency(structure.tuitionFee)}</span>
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          <span className="font-medium">{formatCurrency(structure.totalMiscFees)}</span>
                          <p className="text-xs text-muted-foreground">
                            {structure.miscellaneousFees.length} fee(s)
                          </p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-lg font-bold text-primary">
                          {formatCurrency(structure.totalPerSemester)}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleEdit(structure)}
                            className="rounded-lg"
                          >
                            <Edit className="h-4 w-4 mr-1" />
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => handleDelete(structure.id, structure.program)}
                            className="rounded-lg"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit/Create Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingStructureId ? 'Edit Fee Structure' : 'Create Fee Structure'}
            </DialogTitle>
            <DialogDescription>
              Configure tuition and miscellaneous fees for this program
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6">
            {/* Program Selection */}
            <div className="space-y-2">
              <Label>Select Program *</Label>
              <Select 
                value={selectedProgram} 
                onValueChange={(value) => {
                  setSelectedProgram(value);
                  const program = allPrograms.find(p => p.program === value);
                  if (program) setSelectedDepartment(program.dept);
                }}
                disabled={!!editingStructureId}
              >
                <SelectTrigger className="rounded-xl">
                  <SelectValue placeholder="Choose a program" />
                </SelectTrigger>
                <SelectContent>
                  {availablePrograms.map((prog) => (
                    <SelectItem key={prog.program} value={prog.program}>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-xs uppercase">
                          {prog.dept}
                        </Badge>
                        <span>{prog.program}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Tuition Fee */}
            <div className="space-y-2">
              <Label htmlFor="tuition">Tuition Fee per Semester *</Label>
              <div className="relative">
                <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="tuition"
                  type="number"
                  placeholder="15000"
                  value={tuitionFee}
                  onChange={(e) => setTuitionFee(e.target.value)}
                  className="pl-10 rounded-xl"
                  min="0"
                  step="100"
                />
              </div>
            </div>

            {/* Miscellaneous Fees */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>Miscellaneous Fees</Label>
                <Badge variant="outline">
                  Total: {formatCurrency(miscFees.reduce((sum, fee) => sum + fee.amount, 0))}
                </Badge>
              </div>

              {/* Existing Fees */}
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {miscFees.map((fee, index) => (
                  <div key={index} className="flex items-center gap-2 p-3 border rounded-lg bg-muted/30">
                    <div className="flex-1">
                      <p className="font-medium text-sm">{fee.name}</p>
                    </div>
                    <div className="w-32">
                      <Input
                        type="number"
                        value={fee.amount}
                        onChange={(e) => handleUpdateFeeAmount(index, e.target.value)}
                        className="h-8 text-sm"
                        min="0"
                        step="50"
                      />
                    </div>
                    <span className="text-sm text-muted-foreground w-24">
                      {formatCurrency(fee.amount)}
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleRemoveFee(index)}
                      className="h-8 w-8 p-0"
                    >
                      <X className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                ))}
              </div>

              {/* Add New Fee */}
              <div className="flex items-end gap-2 p-3 border-2 border-dashed rounded-lg">
                <div className="flex-1 space-y-2">
                  <Label htmlFor="new-fee-name" className="text-xs">Fee Name</Label>
                  <Input
                    id="new-fee-name"
                    placeholder="e.g., Insurance Fee"
                    value={newFeeName}
                    onChange={(e) => setNewFeeName(e.target.value)}
                    className="h-8 rounded-lg"
                  />
                </div>
                <div className="w-32 space-y-2">
                  <Label htmlFor="new-fee-amount" className="text-xs">Amount</Label>
                  <Input
                    id="new-fee-amount"
                    type="number"
                    placeholder="0"
                    value={newFeeAmount}
                    onChange={(e) => setNewFeeAmount(e.target.value)}
                    className="h-8 rounded-lg"
                    min="0"
                    step="50"
                  />
                </div>
                <Button
                  size="sm"
                  onClick={handleAddNewFee}
                  className="h-8 rounded-lg"
                >
                  <Plus className="h-4 w-4 mr-1" />
                  Add
                </Button>
              </div>
            </div>

            {/* Total Preview */}
            <div className="bg-gradient-to-r from-green-50 to-emerald-50 p-4 rounded-xl border-2 border-green-200">
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>Tuition Fee:</span>
                  <span className="font-medium">{formatCurrency(parseFloat(tuitionFee) || 0)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span>Miscellaneous Fees:</span>
                  <span className="font-medium">
                    {formatCurrency(miscFees.reduce((sum, fee) => sum + fee.amount, 0))}
                  </span>
                </div>
                <div className="border-t pt-2 flex justify-between">
                  <span className="font-bold">Total per Semester:</span>
                  <span className="text-xl font-bold text-primary">
                    {formatCurrency(calculateTotal())}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  * This does not include course-specific fees, which are added based on enrolled courses
                </p>
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setEditDialogOpen(false)}
              disabled={saving}
              className="rounded-xl"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={saving || !selectedProgram}
              className="rounded-xl bg-primary hover:bg-primary/90"
            >
              <Save className="h-4 w-4 mr-2" />
              {saving ? 'Saving...' : 'Save Fee Structure'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
