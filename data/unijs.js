$(document).ready(function () {
    if ($('#hdfunitypeid').val() == "1") {
        $('#btncentral').addClass("bgcolor");
        $('#btnstate').removeClass("bgcolor");
        $('#btndeemed').removeClass("bgcolor");
        $('#btnstprivate').removeClass("bgcolor");
        $('#btnall').removeClass("bgcolor");
        $('#btnViewDetails').removeClass("bgcolor");
    }
    else if ($('#hdfunitypeid').val() == "2") {
        $('#btnstate').addClass("bgcolor");
        $('#btncentral').removeClass("bgcolor");
        $('#btndeemed').removeClass("bgcolor");
        $('#btnstprivate').removeClass("bgcolor");
        $('#btnall').removeClass("bgcolor");
        $('#btnViewDetails').removeClass("bgcolor");
    }
    else if ($('#hdfunitypeid').val() == "3") {
        $('#btnstprivate').addClass("bgcolor");
        $('#btncentral').removeClass("bgcolor");
        $('#btndeemed').removeClass("bgcolor");
        $('#btnstate').removeClass("bgcolor");
        $('#btnall').removeClass("bgcolor");
        $('#btnViewDetails').removeClass("bgcolor");
    }
    else if ($('#hdfunitypeid').val() == "4") {
        $('#btndeemed').addClass("bgcolor");
        $('#btncentral').removeClass("bgcolor");
        $('#btnstate').removeClass("bgcolor");
        $('#btnstprivate').removeClass("bgcolor");
        $('#btnall').removeClass("bgcolor");
        $('#btnViewDetails').removeClass("bgcolor");
    }

    getuniversity();
    page_click();
});
function getuniversity() {
    //alert("Hi");
    $("#tbl").dataTable().fnDestroy();
    $.ajax({
        method: 'GET',
        url: $('#hdfBaseUrl').val() + 'universitydetails/Getuniversity_details',
        data: { 'unitypeID': $('#hdfunitypeid').val() },
        //async: false
    }).done(function (respond) {
        if (respond['List'].length > 0) {
            //alert("hello");
            $('#tbodyuni').html('');
            var i = 1;
            console.log(respond["List"]);
            $.each(respond["List"], function (index, item) {
                // i++;
                var uide = item['ID'];
                //alert(uide);
                var tr = $('<tr id="trMale' + index + '"></tr>');
                tr.append('<td>' + i++ + '</td>');
                tr.append('<td>' + item['uni_type'] + '</td>');
                tr.append('<td>' + item['uni_name'] + '</td>');
                tr.append('<td>' + item['address'] + '</td>');
                tr.append('<td>' + item['Zip'] + '</td>');
                tr.append('<td>' + item['state'] + '</td>');
                tr.append('<td>' + item['status'] + '</td>');
                if ($('#hdfunitypeid').val() == "3" || ($('#hdfunitypeid').val() == "0" && item['uni_type'] == "Private")) {
                    if (item['url'] != "") {
                        tr.append('<td><a href=' + item['url'] + ' target="_blank" class="red-color">View Website </a>|<br>  <a id="puni" href=' + $('#hdfBaseUrl').val() + 'universitydetails/Private_university_other?id=' + item['ID'] + ' target="_blank" class="red-color">View other details </a></td>');
                    }
                    else {
                        tr.append('<td>NA |<br>  <a id="puni" href=' + $('#hdfBaseUrl').val() + 'universitydetails/Private_university_other?id=' + item['ID'] + ' target="_blank" class="red-color">View other details </a></td>');
                    }
                }
                else if ($('#hdfunitypeid').val() == "4" || ($('#hdfunitypeid').val() == "0" && item['uni_type'] == "Deemed to be Universities")) {
                    if (item['url'] != "") {
                        tr.append('<td><a href=' + item['url'] + ' target="_blank" class="red-color">View Website </a>|<br>  <a id="puni" href=' + $('#hdfBaseUrl').val() + 'universitydetails/deemed_university_other?id=' + item['ID'] + ' target="_blank" class="red-color">View other details </a></td>');
                    }
                    else {
                        tr.append('<td>NA |<br>  <a id="puni" href=' + $('#hdfBaseUrl').val() + 'universitydetails/deemed_university_other?id=' + item['ID'] + ' target="_blank" class="red-color">View other details </a></td>');
                    }
                }
                else {
                    tr.append('<td><a href=' + item['url'] + ' target="_blank" class="red-color">View Website </a>');
                }
                $('#tbodyuni').append(tr);
            });

            var table = $('#tbl').DataTable({
                searchPanes: {
                    order: ['Type', 'state', 'Status'],
                    layout: 'columns-1',
                    cascadePanes: true,
                    count: '{total} found'
                },
                dom: '<"dtsp-verticalContainer"<"dtsp-verticalPanes"P><"dtsp-dataTable"lBfrtip> >',
                "lengthMenu": [[25, 50, -1], [25, 50, "All"]],

                buttons: [
                    {
                        extend: 'pdf',
                        orientation: 'landscape',
                        footer: false,
                        exportOptions: {
                            columns: [0, 1, 2, 3, 4, 5, 6]
                        }
                    },
                    {
                        extend: 'csv',
                        footer: false,
                        exportOptions: {
                            columns: [0, 1, 2, 3, 4, 5, 6]
                        }

                    },
                    {
                        extend: 'excel',
                        footer: false,
                        exportOptions: {
                            columns: [0, 1, 2, 3, 4, 5, 6]
                        }
                    },
                    {
                        extend: 'copy',
                        footer: false,
                        exportOptions: {
                            columns: [0, 1, 2, 3, 4, 5, 6]
                        }
                    }


                ],
                columnDefs: [

                    {
                        searchPanes: {
                            show: true
                        },
                        targets: [1, 5, 6],
                    },
                    {
                        searchPanes: {
                            show: false
                        },
                        targets: [0],
                    },
                    {
                        visible: false,
                        targets: [],
                    }


                ],

                responsive: true
            });
            var container = $('<div/>').insertBefore(table.table().container());
        }

    });
}
function page_click() {
    $('#btncentral').on('click', function () {
        var btn = $(this);
        $('#hdfunitypeid').val("1");
        sessionStorage.setItem("utype", "@StringCipher.Encrypt('1')");
        $(this).addClass("bgcolor");
        $('#btnstate').removeClass("bgcolor");
        $('#btndeemed').removeClass("bgcolor");
        $('#btnstprivate').removeClass("bgcolor");
        $('#btnall').removeClass("bgcolor");
        $('#btnViewDetails').removeClass("bgcolor");
        // btn.style.backgroundColor = "#FF6C3A";
        getuniversity();
    });
    $('#btnstate').on('click', function () {
        var btn = $(this);
        $('#hdfunitypeid').val("2");
        sessionStorage.setItem("utype", "@StringCipher.Encrypt('2')");
        $(this).addClass("bgcolor");
        $('#btncentral').removeClass("bgcolor");
        $('#btndeemed').removeClass("bgcolor");
        $('#btnstprivate').removeClass("bgcolor");
        $('#btnall').removeClass("bgcolor");
        $('#btnViewDetails').removeClass("bgcolor");

        //btn.style.backgroundColor = "#FF6C3A";
        getuniversity();
    });
    $('#btndeemed').on('click', function () {
        var btn = $(this);
        $('#hdfunitypeid').val("4");
        sessionStorage.setItem("utype", "@StringCipher.Encrypt('4')");
        $(this).addClass("bgcolor");
        $('#btnstate').removeClass("bgcolor");
        $('#btncentral').removeClass("bgcolor");
        $('#btnstprivate').removeClass("bgcolor");
        $('#btnall').removeClass("bgcolor");
        $('#btnViewDetails').removeClass("bgcolor");
        //btn.style.backgroundColor = "#FF6C3A";
        getuniversity();
    });
    $('#btnstprivate').on('click', function () {
        var btn = $(this);
        $('#hdfunitypeid').val("3");
        sessionStorage.setItem("utype", "@StringCipher.Encrypt('3')");
        $(this).addClass("bgcolor");
        $('#btnstate').removeClass("bgcolor");
        $('#btndeemed').removeClass("bgcolor");
        $('#btncentral').removeClass("bgcolor");
        $('#btnall').removeClass("bgcolor");
        $('#btnViewDetails').removeClass("bgcolor");
        // btn.style.backgroundColor = "#FF6C3A";
        getuniversity();
    });
    $('#btnall').on('click', function () {
        var btn = $(this);
        $('#hdfunitypeid').val("0");
        sessionStorage.setItem("utype", "@StringCipher.Encrypt('0')");
        $(this).addClass("bgcolor");
        $('#btnstate').removeClass("bgcolor");
        $('#btndeemed').removeClass("bgcolor");
        $('#btncentral').removeClass("bgcolor");
        $('#btnstprivate').removeClass("bgcolor");
        $('#btnViewDetails').removeClass("bgcolor");
        // btn.style.backgroundColor = "#FF6C3A";
        getuniversity();
    });
    $('#btnViewDetails').on('click', function () {
        var btn = $(this);
        var ut1 = $('#hdfunitypeid').val();
        // console.log(ut1);
        $(this).addClass("bgcolor");
        $('#btnstate').removeClass("bgcolor");
        $('#btndeemed').removeClass("bgcolor");
        $('#btncentral').removeClass("bgcolor");
        $('#btnstprivate').removeClass("bgcolor");
        $('#btnViewDetails').removeClass("bgcolor");
        $('#btnall').removeClass("bgcolor");
        if (ut1 === "1") {
            window.location.href = '/universitydetails/universityother?type=ddmCMsxJZgXH2S/m0uMOKQ==';
        }
        else if (ut1 === "2") {
            window.location.href = '/universitydetails/universityother?type=LZ1FUMk6U2JWGNLvhWfVSA==';
        }
        else if (ut1 === "3") {
            window.location.href = '/universitydetails/universityother?type=0wBmFB1Rb4JGVzq9UP/iOg==';
        }
        else if (ut1 === "4") {
            window.location.href = '/universitydetails/universityother?type=UCL6fMspL2LJS89kv++N3A==';
        }
        else if (ut1 === "0") {
            window.location.href = '/universitydetails/universityother?type=MuOh4z0uqRaY2k8Ag10I0g==';
        }


    });


}